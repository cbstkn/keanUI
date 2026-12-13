# Home endpoint contract · `contracts/home/`

![The parts of the home contract, the backends that implement it and the clients that call it](docs/overview.svg)

The home part of the one HTTP contract: what the home panel reads and does, and how a person confirms what an agent proposed. Backends implement it and clients call it; the conformance runner proves it with the checks HOME-001 to HOME-006 and the profile in [`conformance.yaml`](conformance.yaml). No backend serves these routes yet.

**Status:** first slice · **Version:** 0.1.0 (`info.version` of `openapi.yaml`) · **Produced by:** `keanu-home`, whose `wire` module builds these bodies

## The parts

| Part | What it does |
|---|---|
| `GET /home/overview` | The house at a glance: per area the lights on, the covers open and the climate, what needs attention, how many people are home (never who). |
| `GET /home/entities/{entityId}` | One entity the owner exposed, with its allow-listed attributes. An entity that is not exposed is a 404, like one that does not exist. |
| `GET /home/activity` | The audit trail as a cursor page (`?limit=&cursor=`, `nextCursor`, no total): identifiers, hashes and codes, never content. |
| `POST /home/actions` | Ask the house to act. The answer is an `ActionOutcome`: `executed`, `dry_run`, `needs_confirmation`, `denied`, `failed`. A refusal is an outcome, not an error. |
| `GET /home/confirmations`, `GET /home/confirmations/{confirmationId}` | The confirmations waiting for the signed-in person, and one of them exactly as it was raised (`ConfirmationRequest`). |
| `POST /home/confirmations/{confirmationId}/decision` | Approve or decline. The body is the one word; **who decides and whether they authenticated come from the server's session, never from the body.** |
| `examples/` | One valid file for each schema (`*.json`) and invalid ones with the reason they stand for (`invalid/*.json`). Camel case on the wire. |
| `contracts/tests/test_home_contract.py` | Validates every schema and every example, and that every invalid example fails for the reason it states. |
| `conformance.yaml` | The home profile of the conformance runner: the probe a test deployment fills in (an exposed and a hidden entity, a low-risk and a high-risk action, fixture headers for the person and the step-up). |

## Main flows

1. **A plain action.** The panel posts `light.turn_on` on the area `kitchen`. The house resolves it to entity ids, decides it is low risk, runs it and answers `executed` with the entities it touched and the hash of the resolved call.
2. **An action that needs a person.** An agent proposed to open the garage door. The house holds it as a confirmation bound to the hash of the exact call, sends the request out of band, and answers `needs_confirmation` with the `ConfirmationRequest` and a sentence built by code. The agent is told to stop.
3. **The decision.** The person opens `GET /home/confirmations`, reads the summary (every entity with its id beside its name), and posts `{"decision": "approve"}` from a session that authenticated again. The house resolves and decides the call **again now**; if the entities, the policy or the risk changed, nothing runs and the outcome says why. A confirmation is used once, by the person it was raised for, before it expires.
4. **What third-party text may do.** A name nobody reviewed, a calendar entry or a media title is marked `untrusted` (`nameTrust`, `untrustedKeys`). A conversation that read such text cannot cause an effect without a confirmation (`tainted: true`, with its `sources`).

## Examples

```json
{ "status": "needs_confirmation", "risk": "high",
  "entities": [{ "entityId": "cover.garage_door", "name": "Garage door", "nameTrust": "internal", "risk": "high" }],
  "reasons": ["risk_high"],
  "argumentsHash": "79bfb08a9313014e875b3106fa76a654e96349e0c2e63a160805f7f7554c3fdf",
  "confirmation": { "id": "Vq3x9mJ2kP0aXzT4wB7nLg", "tool": "cover.open_cover", "effect": "physical", "level": "step_up",
    "summary": [{ "label": "target", "value": "\"Garage door\" (cover.garage_door)" }],
    "tainted": false, "sources": [], "argumentsHash": "79bfb08a9313014e875b3106fa76a654e96349e0c2e63a160805f7f7554c3fdf",
    "policyVersion": "2026-12", "expiresAt": "2026-12-09T08:02:00Z" },
  "sentence": "Open \"Garage door\" (cover.garage_door)?" }
```

(The summary is shortened here; [`examples/action-outcome-confirmation.json`](examples/action-outcome-confirmation.json) is the whole value.)

## Reference

- **The shape of `ConfirmationRequest`** is the guard's, field for field: `id`, `tool`, `effect` (`physical`, `write_shared`, `communicate`), `level` (`confirm`, `step_up`), `summary[{label, value}]`, `tainted`, `sources[{kind, ref}]`, `argumentsHash`, `policyVersion`, `expiresAt`. `argumentsHash` is the SHA-256 of the canonical JSON (RFC 8785) of `{domain, action, entityIds, data}`, with the entity ids the house resolved.
- **`Problem`** is declared in `openapi.yaml` with the members of the errors contract until that contract is the one source. Home codes carry the `home.` prefix (`home.confirmation_expired`, `home.wrong_actor`, `home.step_up_required`, `home.hub_unavailable`); `detail` never holds an exception message, a name or a hub's own words.
- **Free-form objects:** `data` (service data) and `attributes` keep Home Assistant's own snake_case keys; every other property is camelCase. `data` cannot name another target (`entity_id`, `area_id` and the like are refused by the house).
- **`reasons`** are a closed list of stable codes (`Reason`); a new one is a new contract version. The package tests that the policy's and the house's codes are all in it.
- **Check:** Run `./check homeui` for the two clients. Server conformance tests belong to the backend.

Diagram source: [`docs/overview.d2`](docs/overview.d2).

## Working on this contract

Keep `openapi.yaml`, its examples and the two frontend clients in sync when changing a contract.
