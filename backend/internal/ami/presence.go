package ami

import (
	"strings"

	"github.com/phucnad9121/kallo/backend/internal/contracts"

	"github.com/phucnad9121/kallo/backend/internal/tenancy"
)

// ParseAgentPresence chuyển sự kiện DeviceStateChange hoặc ExtensionStatus của Asterisk thành AgentPresence.
func ParseAgentPresence(msg Message) (contracts.AgentPresence, bool) {
	switch msg["Event"] {
	case "EndpointList":
		_, ext, ok := tenancy.ParseChannel("PJSIP/" + msg["ObjectName"])
		if !ok {
			return contracts.AgentPresence{}, false
		}
		return contracts.AgentPresence{AgentId: ext, Extension: ext, Status: mapDeviceState(msg["DeviceState"])}, true
	case "DeviceStateChange":
		_, ext, ok := tenancy.ParseChannel(msg["Device"])
		if !ok {
			return contracts.AgentPresence{}, false
		}
		return contracts.AgentPresence{
			AgentId:   ext,
			Extension: ext,
			Status:    mapDeviceState(msg["State"]),
		}, true

	case "ExtensionStatus":
		ext := msg["Exten"]
		if ext == "" {
			return contracts.AgentPresence{}, false
		}
		return contracts.AgentPresence{
			AgentId:   ext,
			Extension: ext,
			Status:    mapExtensionStatus(msg["StatusText"]),
		}, true
	}
	return contracts.AgentPresence{}, false
}

func mapDeviceState(state string) string {
	switch strings.NewReplacer("_", "", " ", "").Replace(strings.ToUpper(state)) {
	case "NOTINUSE":
		return "available"
	case "RINGING", "RINGINUSE":
		return "ringing"
	case "INUSE", "BUSY", "ONHOLD":
		return "busy"
	default:
		return "offline"
	}
}

func mapExtensionStatus(statusText string) string {
	switch strings.ToLower(statusText) {
	case "idle":
		return "available"
	case "ringing", "inuse&ringing":
		return "ringing"
	case "inuse", "busy", "hold":
		return "busy"
	default:
		return "offline"
	}
}
