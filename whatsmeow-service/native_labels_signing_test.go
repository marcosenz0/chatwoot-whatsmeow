package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"testing"
	"time"
)

func syntheticPaidRequest(t *testing.T) paidLabelRequest {
	t.Helper()
	t.Setenv("NATIVE_PAID_SIGNING_SECRET", "synthetic-secret-not-used-in-production-32-bytes")
	t.Setenv("NATIVE_PAID_ALLOWED_CHANNEL", "demo")
	t.Setenv("NATIVE_PAID_ALLOWED_ACCOUNT", "2")
	t.Setenv("NATIVE_PAID_LABEL_ID", "demo-label")
	t.Setenv("NATIVE_PAID_WRITE_ENABLED", "true")
	return paidLabelRequest{AccountID: 2, ConversationID: 42, OrderID: "00000000-0000-0000-0000-000000000001", AmountCents: 1490, LabelID: "demo-label", ChatJID: "555000000000@s.whatsapp.net", ExpiresUnix: time.Now().Add(time.Minute).Unix(), Nonce: "1234567890abcdef1234567890abcdef"}
}

func TestPaidAuthorizationBindsEveryFieldAndConfiguration(t *testing.T) {
	req := syntheticPaidRequest(t)
	mac := hmac.New(sha256.New, []byte("synthetic-secret-not-used-in-production-32-bytes"))
	mac.Write([]byte(paidPayload(req, "demo")))
	sig := hex.EncodeToString(mac.Sum(nil))
	if err := validatePaidLabelSignature(req, "demo", sig, time.Now()); err != nil {
		t.Fatal(err)
	}
	for name, mutate := range map[string]func(*paidLabelRequest){
		"account":      func(r *paidLabelRequest) { r.AccountID++ },
		"conversation": func(r *paidLabelRequest) { r.ConversationID++ },
		"order":        func(r *paidLabelRequest) { r.OrderID = "00000000-0000-0000-0000-000000000002" },
		"amount":       func(r *paidLabelRequest) { r.AmountCents++ },
		"label":        func(r *paidLabelRequest) { r.LabelID = "different-label" },
		"target":       func(r *paidLabelRequest) { r.ChatJID = "555000000001@s.whatsapp.net" },
		"nonce":        func(r *paidLabelRequest) { r.Nonce = "00000000000000000000000000000000" },
		"expiry":       func(r *paidLabelRequest) { r.ExpiresUnix++ },
	} {
		t.Run(name, func(t *testing.T) {
			changed := req
			mutate(&changed)
			if validatePaidLabelSignature(changed, "demo", sig, time.Now()) == nil {
				t.Fatal("modified signed request accepted")
			}
		})
	}
	if validatePaidLabelSignature(req, "other", sig, time.Now()) == nil || validatePaidLabelSignature(req, "demo", sig, time.Now().Add(2*time.Minute)) == nil {
		t.Fatal("scope or expiry bypassed")
	}
	t.Setenv("NATIVE_PAID_WRITE_ENABLED", "false")
	if validatePaidLabelSignature(req, "demo", sig, time.Now()) == nil {
		t.Fatal("write-disabled mode accepted mutation")
	}
}

func TestStablePaidOrderHashIgnoresAuthorizationRenewalButNotTarget(t *testing.T) {
	r := syntheticPaidRequest(t)
	hash := paidRequestHash(r, "demo")
	r.ExpiresUnix++
	r.Nonce = "00000000000000000000000000000000"
	if paidRequestHash(r, "demo") != hash {
		t.Fatal("renewal escaped order deduplication")
	}
	r.ChatJID = "555000000001@s.whatsapp.net"
	if paidRequestHash(r, "demo") == hash {
		t.Fatal("target not bound to receipt")
	}
}

func TestPaidAuthorizationForSchoolLabelsRequiresMatchingAmount(t *testing.T) {
	req := syntheticPaidRequest(t)
	t.Setenv("NATIVE_PAID_ALLOWED_AMOUNTS_CENTS", "")
	sign := func(value paidLabelRequest) string {
		mac := hmac.New(sha256.New, []byte("synthetic-secret-not-used-in-production-32-bytes"))
		mac.Write([]byte(paidPayload(value, "demo")))
		return hex.EncodeToString(mac.Sum(nil))
	}
	legacy := sign(req)
	req.AmountCents = 1290
	if err := validatePaidLabelSignature(req, "demo", sign(req), time.Now()); err != nil {
		t.Fatal(err)
	}
	if validatePaidLabelSignature(req, "demo", legacy, time.Now()) == nil {
		t.Fatal("a different offer's signature authorized this sale")
	}
	for _, values := range []string{"1490", "1290,invalid", "1290,-1"} {
		t.Setenv("NATIVE_PAID_ALLOWED_AMOUNTS_CENTS", values)
		if validatePaidLabelSignature(req, "demo", sign(req), time.Now()) == nil {
			t.Fatalf("ineligible amount policy accepted: %q", values)
		}
	}
}

func TestOwnerSmokeTestCannotAuthorizeCustomerOrProductionSale(t *testing.T) {
	req := syntheticPaidRequest(t)
	req.purpose = "test"
	t.Setenv("NATIVE_PAID_WRITE_ENABLED", "false")
	t.Setenv("NATIVE_PAID_TEST_WRITE_ENABLED", "true")
	t.Setenv("NATIVE_PAID_TEST_JID", req.ChatJID)
	t.Setenv("NATIVE_PAID_TEST_SIGNING_SECRET", "different-synthetic-secret-dedicated-to-smoke-test")
	mac := hmac.New(sha256.New, []byte("different-synthetic-secret-dedicated-to-smoke-test"))
	mac.Write([]byte(paidPayload(req, "demo")))
	sig := hex.EncodeToString(mac.Sum(nil))
	if err := validatePaidLabelSignature(req, "demo", sig, time.Now()); err != nil {
		t.Fatal(err)
	}
	wrong := req
	wrong.purpose = "payment"
	if validatePaidLabelSignature(wrong, "demo", sig, time.Now()) == nil {
		t.Fatal("smoke test authorized a sale")
	}
	wrong = req
	wrong.ChatJID = "555000000001@s.whatsapp.net"
	if validatePaidLabelSignature(wrong, "demo", sig, time.Now()) == nil {
		t.Fatal("smoke test escaped owner contact")
	}
	t.Setenv("NATIVE_PAID_TEST_WRITE_ENABLED", "false")
	if validatePaidLabelSignature(req, "demo", sig, time.Now()) == nil {
		t.Fatal("disabled smoke test accepted")
	}
}

func TestSecondaryPaidAuthorizationUsesOnlyItsOwnConfiguration(t *testing.T) {
	request := syntheticPaidRequest(t)
	const secondary = "28"
	const secondarySecret = "separate-synthetic-secondary-signing-secret"
	t.Setenv("NATIVE_PAID_ALLOWED_CHANNEL_SECONDARY", secondary)
	t.Setenv("NATIVE_PAID_ALLOWED_ACCOUNT_SECONDARY", "2")
	t.Setenv("NATIVE_PAID_LABEL_ID_SECONDARY", "secondary-paid")
	t.Setenv("NATIVE_PAID_SIGNING_SECRET_SECONDARY", secondarySecret)
	t.Setenv("NATIVE_PAID_WRITE_ENABLED_SECONDARY", "true")
	t.Setenv("NATIVE_PAID_ALLOWED_AMOUNTS_CENTS_SECONDARY", "1400,1490,1500")
	request.LabelID = "secondary-paid"
	request.AmountCents = 1400
	sign := func(secret string, value paidLabelRequest) string {
		mac := hmac.New(sha256.New, []byte(secret))
		mac.Write([]byte(paidPayload(value, secondary)))
		return hex.EncodeToString(mac.Sum(nil))
	}
	if err := validatePaidLabelSignature(request, secondary, sign(secondarySecret, request), time.Now()); err != nil {
		t.Fatal(err)
	}
	if validatePaidLabelSignature(request, secondary, sign("synthetic-secret-not-used-in-production-32-bytes", request), time.Now()) == nil {
		t.Fatal("primary signing key accepted on the secondary channel")
	}
	t.Setenv("NATIVE_PAID_ALLOWED_AMOUNTS_CENTS_SECONDARY", "")
	request.AmountCents = 1490
	if validatePaidLabelSignature(request, secondary, sign(secondarySecret, request), time.Now()) == nil {
		t.Fatal("secondary channel fell back to the primary amount policy")
	}
}
