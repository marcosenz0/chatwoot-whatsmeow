package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/polymorfa/hypermeow/store"
)

var paidOrderID = regexp.MustCompile(`^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$`)
var paidNonce = regexp.MustCompile(`^[a-fA-F0-9]{32}$`)
var paidLabelID = regexp.MustCompile(`^[a-zA-Z0-9_-]{1,64}$`)
var paidJID = regexp.MustCompile(`^[0-9]{5,32}@(s\.whatsapp\.net|lid)$`)

func nativeLabelChannelAllowed(channel string) bool {
	return channel != "" && (channel == os.Getenv("NATIVE_PAID_ALLOWED_CHANNEL") ||
		channel == os.Getenv("NATIVE_PAID_ALLOWED_CHANNEL_SECONDARY"))
}

func nativePaidSetting(channel, name string) string {
	if channel == "" {
		return ""
	}
	if channel == os.Getenv("NATIVE_PAID_ALLOWED_CHANNEL") {
		return os.Getenv(name)
	}
	if channel == os.Getenv("NATIVE_PAID_ALLOWED_CHANNEL_SECONDARY") {
		return os.Getenv(name + "_SECONDARY")
	}
	return ""
}

// Extra catalogue scope does not authorize identity, association checks or writes.
func nativeLabelReadAllowed(channel string) bool {
	if nativeLabelChannelAllowed(channel) {
		return true
	}
	for _, allowed := range strings.Split(os.Getenv("NATIVE_LABEL_READ_CHANNELS"), ",") {
		allowed = strings.TrimSpace(allowed)
		if allowed != "" && channel == allowed {
			return true
		}
	}
	return false
}

func nativeLabelFeatureConfigured() bool {
	return os.Getenv("NATIVE_PAID_ALLOWED_CHANNEL") != "" || os.Getenv("NATIVE_PAID_ALLOWED_CHANNEL_SECONDARY") != ""
}

func nativePaidWriteEnabled(channel string) bool {
	return nativePaidSetting(channel, "NATIVE_PAID_WRITE_ENABLED") == "true"
}

func anyNativePaidWriteEnabled() bool {
	return nativePaidWriteEnabled(os.Getenv("NATIVE_PAID_ALLOWED_CHANNEL")) ||
		nativePaidWriteEnabled(os.Getenv("NATIVE_PAID_ALLOWED_CHANNEL_SECONDARY"))
}

func nativePaidTestEnabled() bool {
	return os.Getenv("NATIVE_PAID_TEST_WRITE_ENABLED") == "true"
}

func nativePaidAmountAllowed(channel string, amount int64) bool {
	configured := nativePaidSetting(channel, "NATIVE_PAID_ALLOWED_AMOUNTS_CENTS")
	if configured == "" && channel == os.Getenv("NATIVE_PAID_ALLOWED_CHANNEL") {
		configured = "1490,1290"
	}
	allowed := false
	for _, entry := range strings.Split(configured, ",") {
		value, err := strconv.ParseInt(strings.TrimSpace(entry), 10, 64)
		if err != nil || value <= 0 {
			return false
		}
		allowed = allowed || value == amount
	}
	return allowed
}

func paidSignatureVersion(req paidLabelRequest) string {
	if req.purpose == "test" {
		return "test-v1"
	}
	return "v1"
}

func nativePaidSessionMatches(channel string, device *store.Device) bool {
	actual := nativePaidSessionIdentity(device)
	expected := nativePaidSetting(channel, "NATIVE_PAID_EXPECTED_SESSION_IDENTITY")
	return actual != "" && len(expected) == 64 && subtle.ConstantTimeCompare([]byte(actual), []byte(expected)) == 1
}

func verifyConfiguredPaidCatalogue(channel string, cat *nativeLabelCatalog, requestedID string) error {
	configured, err := strconv.ParseInt(nativePaidSetting(channel, "NATIVE_PAID_PREDEFINED_ID"), 10, 32)
	if err != nil || nativePaidSetting(channel, "NATIVE_PAID_LABEL_ID") != requestedID {
		return errors.New("paid_label_not_configured")
	}
	cat.mu.Lock()
	defer cat.mu.Unlock()
	label, ok := cat.bySession["snapshot"][requestedID]
	if !ok || label.predefinedID == nil || int64(*label.predefinedID) != configured {
		return errors.New("paid_label_configuration_changed")
	}
	return nil
}

func paidPayload(req paidLabelRequest, channel string) string {
	return fmt.Sprintf("%s\n%s\n%d\n%d\n%s\n%d\n%s\n%s\n%d\n%s", paidSignatureVersion(req), channel, req.AccountID, req.ConversationID, req.OrderID, req.AmountCents, req.LabelID, req.ChatJID, req.ExpiresUnix, req.Nonce)
}

// The stable hash binds an order forever; rotating its nonce or expiry never
// permits sending the same payment to another chat or applying it a second time.
func paidRequestHash(req paidLabelRequest, channel string) string {
	stable := fmt.Sprintf("%s\n%s\n%d\n%d\n%s\n%d\n%s\n%s", paidSignatureVersion(req), channel, req.AccountID, req.ConversationID, strings.ToLower(req.OrderID), req.AmountCents, req.LabelID, req.ChatJID)
	hash := sha256.Sum256([]byte(stable))
	return hex.EncodeToString(hash[:])
}

func validatePaidLabelSignature(req paidLabelRequest, channel, signature string, now time.Time) error {
	secret := nativePaidSetting(channel, "NATIVE_PAID_SIGNING_SECRET")
	enabled := nativePaidWriteEnabled(channel)
	if req.purpose == "test" {
		secret = os.Getenv("NATIVE_PAID_TEST_SIGNING_SECRET")
		enabled = channel == os.Getenv("NATIVE_PAID_ALLOWED_CHANNEL") && nativePaidTestEnabled() &&
			os.Getenv("NATIVE_PAID_TEST_JID") != "" && req.ChatJID == os.Getenv("NATIVE_PAID_TEST_JID")
	}
	account, err := strconv.ParseInt(nativePaidSetting(channel, "NATIVE_PAID_ALLOWED_ACCOUNT"), 10, 64)
	if !enabled || len(secret) < 32 || !nativeLabelChannelAllowed(channel) || err != nil || account <= 0 || req.AccountID != account || req.ConversationID <= 0 {
		return errors.New("scope_invalid")
	}
	configuredLabel := nativePaidSetting(channel, "NATIVE_PAID_LABEL_ID")
	if configuredLabel == "" || req.LabelID != configuredLabel || !nativePaidAmountAllowed(channel, req.AmountCents) || !paidOrderID.MatchString(req.OrderID) || !paidNonce.MatchString(req.Nonce) || !paidLabelID.MatchString(req.LabelID) || !paidJID.MatchString(req.ChatJID) {
		return errors.New("input_invalid")
	}
	if req.ExpiresUnix <= now.Unix() || req.ExpiresUnix > now.Add(90*time.Second).Unix() {
		return errors.New("expiry_invalid")
	}
	decoded, err := hex.DecodeString(strings.TrimSpace(signature))
	if err != nil {
		return errors.New("signature_invalid")
	}
	mac := hmac.New(sha256.New, []byte(secret))
	_, _ = mac.Write([]byte(paidPayload(req, channel)))
	if !hmac.Equal(decoded, mac.Sum(nil)) {
		return errors.New("signature_invalid")
	}
	return nil
}
