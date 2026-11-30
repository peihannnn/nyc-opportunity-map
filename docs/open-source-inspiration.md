# Open-source inspiration and adaptation

Opportunity Map studies proven product and engineering patterns, then implements
its own domain-specific versions. No third-party source code was copied for the
source-health feature.

## Patterns adapted now

| Project                                                              | Useful pattern                                                                  | Opportunity Map adaptation                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Crucix](https://github.com/calesthio/Crucix)                        | Parallel, failure-tolerant intelligence sweeps and explicit deltas              | A weekly source sweep runs at most five probes concurrently, isolates failures, and produces a batch summary instead of failing the entire job. Crucix is AGPL-licensed, so this is a clean original implementation of the architectural idea rather than a code port. |
| [Uptime Kuma](https://github.com/louislam/uptime-kuma)               | Human-readable service health and operational status views                      | Curators see healthy, unresolved, and review-needed counts plus a prioritized issue queue. The public directory is not turned into a technical monitoring dashboard.                                                                                                   |
| [changedetection.io](https://github.com/dgtlmoon/changedetection.io) | Treating change as a reviewable event instead of silently replacing prior state | The current release records conservative source states. A later release can add field-level snapshots and curator-approved diffs for deadlines, eligibility, and application links.                                                                                    |
| [Open Referral HSDS](https://github.com/openreferral/specification)  | A shared vocabulary for organizations, services, locations, and access          | The roadmap separates provider identity, program details, eligibility, delivery location, and application access rather than storing everything in description text.                                                                                                   |
| [U.S. Web Design System](https://github.com/uswds/uswds)             | Accessibility-first public-service components and plain-language guidance       | Controls use semantic HTML, visible focus states, text alternatives, minimum touch targets, and explicit data limitations.                                                                                                                                             |

## Safety and trust decisions

- One 404 is not enough to remove an opportunity. Only two consecutive 404/410
  observations can mark a source as confirmed broken.
- A 403, 429, timeout, or 5xx response stays visible and enters human review.
- Private-network and credential-bearing URLs are rejected before probing to
  reduce server-side request-forgery risk.
- The cron endpoint requires a server-only bearer secret and uses a constant-time
  comparison.
- Automated checks do not overwrite a curator's unrelated manual hide decision.
- Health checks do not change the content `updated_at` timestamp, keeping data
  freshness separate from operational monitoring.

## Good next adaptations

1. Add immutable source snapshots and a curator-visible “what changed” diff.
2. Store health-check events separately so trends and recovery time can be
   measured without overloading the current entry record.
3. Align future service, location, schedule, and accessibility fields with the
   Open Referral vocabulary where it improves interoperability.
4. Add automated accessibility checks and keyboard-flow tests using USWDS as a
   review reference, while keeping Opportunity Map's own visual identity.

Each future adaptation should be evaluated for user value, maintenance cost,
privacy impact, and license compatibility before implementation.
