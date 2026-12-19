package whatsmeow

import (
	"context"
	"testing"

	"github.com/polymorfa/hypermeow/types"
)

func TestInboxStatusPrivacy(t *testing.T) {
	first := types.NewJID("15550001111", types.DefaultUserServer)
	second := types.NewJID("15550002222", types.DefaultUserServer)
	outside := types.NewJID("15550003333", types.DefaultUserServer)
	for _, tc := range []struct {
		privacy types.StatusPrivacyType
		want    types.JID
	}{
		{types.StatusPrivacyTypeBlacklist, first},
		{types.StatusPrivacyTypeWhitelist, second},
	} {
		rule := types.StatusPrivacy{Type: tc.privacy, List: []types.JID{second, outside}}
		allowed, err := (&Client{}).statusAudience(context.Background(), []types.JID{first, second}, rule)
		if err != nil || len(allowed) != 1 || allowed[0] != tc.want {
			t.Fatalf("unexpected audience for %s: %v, %v", tc.privacy, allowed, err)
		}
	}
}
