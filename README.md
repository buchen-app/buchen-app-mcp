# buchen.app MCP server

Connect your AI assistant to [buchen.app](https://buchen.app), the online booking system for small service
businesses. With this [Model Context Protocol](https://modelcontextprotocol.io) server, assistants like Claude
Desktop, Claude Code, Cursor or VS Code can read your bookings, find free times, create, reschedule and cancel
appointments, answer booking requests, look up customers and summarize your numbers.

Ask things like:

- "Which appointments do I have tomorrow?"
- "When is Anna free next week for a haircut?"
- "Book Ms. Müller for a haircut with Anna on Friday at 10 am."
- "Cancel the booking of Mr. Schulz and tell him we are closed."
- "Move Ms. Keller to Thursday at 3 pm with Ben."
- "Block Friday for Anna, she is on vacation."
- "Who works on Saturday, and is anyone on holiday next week?"
- "How many appointments and how much revenue did we have this month?"

Using Claude on claude.ai or in the Claude apps? Add buchen.app from the Claude directory instead, without an API
key and without Node.js: [claude.ai/directory/buchen-app](https://claude.ai/directory/buchen-app). Setup and
troubleshooting: [buchen.app/integrationen/ki-assistent](https://buchen.app/integrationen/ki-assistent).

## Requirements

- A business on [buchen.app](https://buchen.app) with the Pro plan.
- An API key: in buchen.app open **Einstellungen (Settings) > Verbindungen > API** and create a key. It starts
  with `ba_` and is shown only once. Enable **Darf schreiben** (write access) if the assistant should change
  bookings, customers or time off. Reading works with every key.
- Node.js 20 or later.

## Setup

The server runs locally over stdio and reads the key from the environment variable `BUCHEN_APP_API_KEY`.

### Claude Desktop, Cursor and other clients with a JSON config

```json
{
  "mcpServers": {
    "buchen-app": {
      "command": "npx",
      "args": ["-y", "buchen-app-mcp"],
      "env": {
        "BUCHEN_APP_API_KEY": "ba_your_key"
      }
    }
  }
}
```

### Claude Code

```bash
claude mcp add buchen-app -e BUCHEN_APP_API_KEY=ba_your_key -- npx -y buchen-app-mcp
```

### VS Code

```json
{
  "servers": {
    "buchen-app": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "buchen-app-mcp"],
      "env": { "BUCHEN_APP_API_KEY": "ba_your_key" }
    }
  }
}
```

## Tools

| Tool | What it does |
|---|---|
| `get_account` | Checks the key, returns business name, booking link, time zone, opening hours and the current time |
| `list_services` | Services with id, duration and price |
| `list_staff` | Staff members with id |
| `list_bookings` | Bookings filtered by status, start time or customer, with paging |
| `get_booking` | One booking with service, staff member, customer and price |
| `create_booking` | Creates a confirmed booking, the customer gets the confirmation email |
| `cancel_booking` | Cancels a booking, the customer gets the cancellation email |
| `find_customers` | Searches customers by part of name, email or phone, or finds one by email |
| `upsert_customer` | Creates a customer or updates name and phone |
| `list_events` | Recent booking events: created, confirmed, cancelled, rescheduled and more |
| `get_availability` | Free times of a service as on the booking page, up to 31 days per call |
| `get_schedule` | Working hours, time off and closed days, up to 92 days per call |
| `get_stats` | Statistics for this month, last month, the last 90 days or this year |
| `reschedule_booking` | Moves a booking to a new time or staff member, the customer gets an email |
| `decide_request` | Confirms or declines an open request, the customer gets an email |
| `mark_no_show` | Marks a booking as no-show after it has started, no email |
| `add_booking_note` | Appends text to the internal note, never shown to the customer |
| `add_time_off` | Blocks time for a staff member, without a reason |

`create_booking`, `cancel_booking`, `upsert_customer` and the last five tools write, all others only read. Writing
tools need a key with **Darf schreiben** and work like the portal: every change is logged, and the customer gets the
same emails.

Times without a time zone are read in the time zone of the business. A booking for a time that is already taken
fails with a clear error, buchen.app never double-books a slot.

## Troubleshooting

The assistant sees the error code and message of the API. The common ones:

| Code | Meaning | What to do |
|---|---|---|
| `missing_api_key` | `BUCHEN_APP_API_KEY` is not set | Add the key to the `env` block of your client config and restart the client |
| `invalid_key` | Key wrong or revoked | Create a new key in the portal |
| `pro_required` | The API is part of the Pro plan | Switch the business to Pro |
| `write_not_allowed` | The key is read-only | Create a key with **Darf schreiben** |
| `slot_taken` | The time slot is already taken | Ask the assistant for another time |
| `invalid_range` | Date range invalid or too long | Ask for a shorter range |
| `not_a_request` | The booking is not an open request | Check the status with `get_booking` |
| `booking_not_allowed` | Not possible like this, the reason is in the message | Follow the message, for example wait until the appointment has started |
| `rate_limited` | More than 120 requests per minute | Wait a minute and try again |

## Privacy and security

- The key is sent only to `https://buchen.app/api/v1`, in the `Authorization` header.
- The API never returns answers to booking questions or uploaded files.
- Time off comes and goes in without a reason. Statistics contain no figures per staff member.
- Internal notes can only be appended to. The tools never read, change or delete existing note text.
- Each key can be revoked in the portal at any time.

Full API reference: [buchen.app API documentation](https://buchen.app/integrationen/api/en).

## Kurz auf Deutsch

Mit diesem MCP-Server greift Ihr KI-Assistent auf Ihr Konto bei [buchen.app](https://buchen.app) zu. Er liest
Termine und freie Zeiten, legt Buchungen an, verschiebt sie oder sagt sie ab, entscheidet Anfragen, findet Kunden und
fasst Ihre Zahlen zusammen. Für Claude im
Browser oder in den Claude-Apps fügen Sie buchen.app ohne API-Schlüssel aus dem Verzeichnis hinzu:
[claude.ai/directory/buchen-app](https://claude.ai/directory/buchen-app), Anleitung unter
[buchen.app/integrationen/ki-assistent](https://buchen.app/integrationen/ki-assistent). Für diesen Server brauchen Sie den Tarif Pro und einen API-Schlüssel aus dem
Portal unter Einstellungen, Verbindungen, API. Für jede Änderung braucht der Schlüssel das Recht
„Darf schreiben“. Die API-Dokumentation steht unter [buchen.app/integrationen/api](https://buchen.app/integrationen/api).

## Links

- [buchen.app](https://buchen.app) - online booking for small service businesses
- [n8n node for buchen.app](https://github.com/buchen-app/n8n-nodes-buchen-app)

## License

[MIT](LICENSE.md)
