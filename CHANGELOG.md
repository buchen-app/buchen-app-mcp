# Changelog

## 0.2.1

- Tool descriptions only state what a tool does. They no longer name other tools or tell the assistant what to do.
  Guidance on order and on confirming with the user moved to the server instructions. No change in behavior.
- README: the remote connector is now listed in the Claude directory (claude.ai/directory/buchen-app).

## 0.2.0

- New tools, all read-only: `get_availability` (free times of a service, as on the booking page),
  `get_schedule` (working hours, time off without a reason, closed days) and `get_stats` (statistics as in the
  portal, without figures per staff member).
- `find_customers`: new `search` for part of the name, email or phone number, at most 10 matches.
- `list_bookings`: new `customer_id` filter for the booking history of one customer.
- `get_account` also returns the opening hours.
- New writing tools, each needs a key with write access: `reschedule_booking`, `decide_request` (confirm or decline
  a request), `mark_no_show`, `add_booking_note` (append only) and `add_time_off` (without a reason).
- README: names the clients that are tested and links the connector for Claude without an API key.
- Package, registry and LobeHub descriptions list all 18 tools.

## 0.1.1

- README: troubleshooting table with the common API error codes.
- Releases are published through npm trusted publishing (OIDC), without a stored token.

## 0.1.0

- First release: MCP server over stdio for the buchen.app API.
- Tools: get_account, list_services, list_staff, list_bookings, get_booking, create_booking, cancel_booking,
  find_customers, upsert_customer, list_events.
