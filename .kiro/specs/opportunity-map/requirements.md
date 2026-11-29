# Requirements Document

## Introduction

Opportunity Map is a public web application that helps NYC students and early-career people discover credible pathways to learning, work, and community support across the five boroughs. It does not calculate or claim a universal social-mobility score. Instead, it makes opportunity gaps visible through clearly sourced, limited indicators and a curated, filterable directory of programs.

The V1 target geography is the five NYC boroughs only: Manhattan, Brooklyn, Queens, the Bronx, and Staten Island.

---

## Glossary

- **App**: The Opportunity Map web application.
- **Directory**: The curated, structured collection of opportunity listings shown to users.
- **Entry**: A single record in the Directory representing one program, organization, or resource.
- **Explorer**: A user of the App — a NYC high school student, college student, recent graduate, or early-career person seeking opportunities.
- **Category**: One of the five V1 program types: Learning Programs, Career-Readiness Programs, Mentorship and Networking, Community Organizations, Scholarships and Financial Aid.
- **Stage**: The user's self-selected life stage used to filter results: High School, College Student, or Recent Graduate / Early Career.
- **Borough**: One of the five NYC boroughs — Manhattan, Brooklyn, Queens, the Bronx, or Staten Island.
- **Neighborhood**: A sub-borough geography (e.g., NTA or community district) used for map display and filtering when data quality permits.
- **Resource Density**: The count of Directory Entries mapped to a given Borough or Neighborhood, presented as a count, not an index or score.
- **Source Record**: The metadata attached to every Entry and indicator showing the originating organization, URL, and date last verified.
- **Map View**: The interactive map showing Entry locations and Resource Density by Borough or Neighborhood.
- **Comparison View**: The tabular or chart view showing Entry counts by Borough and Category, with optional context data.
- **Context Indicator**: A single, sourced, comparable public data point (e.g., youth population estimate) shown alongside Resource Density to provide scale. Never combined into a composite score.
- **Curator**: The single internal team member responsible for adding, updating, and retiring Directory Entries in V1.
- **Admin Interface**: A password-protected interface used by the Curator to manage Directory content.
- **Seed Dataset**: A structured local dataset of manually verified Entries used to populate the Directory at V1 launch.
- **Health Check**: An automated process that attempts to validate the HTTP reachability of a published Entry's source URL.
- **Tags**: An optional list of free-text strings attached to an Entry to aid search and discovery.

---

## Requirements

### Requirement 1: Directory Discovery

**User Story:** As an Explorer, I want to browse and search a directory of credible NYC opportunity programs, so that I can find programs relevant to my situation without already knowing where to look.

#### Acceptance Criteria

1. THE App SHALL display a searchable Directory of Entries covering the five V1 Categories: Learning Programs, Career-Readiness Programs, Mentorship and Networking, Community Organizations, and Scholarships and Financial Aid.
2. WHEN an Explorer submits a search query, THE App SHALL return all Entries whose name, description, or tags contain the query terms, within 2 seconds on a standard broadband connection.
3. WHEN an Explorer applies one or more filters, THE App SHALL display only Entries matching all selected filter values simultaneously.
4. THE App SHALL support filtering by Borough, Category, Stage (High School, College Student, Recent Graduate / Early Career), and Cost (Free, Low-Cost).
5. WHEN an Explorer selects an Entry, THE App SHALL display the Entry detail page showing: program name, organization name, description, eligibility notes, cost, location or service area, website URL, and the Source Record.
6. WHEN no Entries match the active filters or search query, THE App SHALL display an explanatory message and suggest broadening filters rather than showing an empty screen.
7. THE App SHALL display each Entry's eligibility notes as text sourced directly from the provider organization, without paraphrasing eligibility requirements related to immigration status, income, or demographic qualifications.

---

### Requirement 2: Map View

**User Story:** As an Explorer, I want to see programs plotted on a map of NYC, so that I can understand what is available near me or in my borough.

#### Acceptance Criteria

1. THE App SHALL display a Map View that plots a point marker for every Entry with a verified stored latitude and longitude, and SHALL list every Entry that lacks verified coordinates in an accessible, non-map list alternative. THE App SHALL NOT create a marker from an approximated, geocoded, or borough-derived location.
2. WHEN an Explorer selects a Borough on the Map View, THE App SHALL highlight the selected borough and filter the displayed markers, the accessible list, and the Entry counts to that borough. Borough selection is a highlight and filter control only and SHALL NOT create any approximate location point for an Entry.
3. WHEN Resource Density is shown by Borough, THE App SHALL display a visible disclaimer stating that fewer mapped resources does not indicate fewer actual opportunities, and that coverage reflects available public data.
4. WHEN an Explorer clicks or keyboard-activates a map marker, THE App SHALL display a summary card for that Entry with a link to the Entry detail page.
5. THE App SHALL not combine Resource Density with any other indicator to produce a composite score or ranking.
6. WHEN an Entry does not have verified stored coordinates, THE App SHALL present that Entry in the accessible list alternative with its borough/service-area shown as text, rather than placing it at a borough centroid or any other approximated point.

---

### Requirement 3: Comparison View

**User Story:** As an Explorer, I want to compare the number and types of programs available across NYC boroughs, so that I can understand relative resource availability without being misled by unsupported claims.

#### Acceptance Criteria

1. THE App SHALL display a Comparison View showing Entry counts broken down by Borough and Category.
2. WHERE a credible, publicly available Context Indicator is available (e.g., youth population estimate from NYC DCP or US Census), THE App SHALL display that indicator alongside Resource Density counts to provide scale.
3. WHEN a Context Indicator is displayed, THE App SHALL show its source name, source URL, and the date it was last updated.
4. THE App SHALL not display a Context Indicator unless it is available for all five Boroughs, to prevent misleading partial comparisons.
5. THE App SHALL not combine multiple Context Indicators or Resource Density values into a composite index or score.
6. THE App SHALL include a plain-language explanation of what the Comparison View shows and what conclusions cannot be drawn from it.

---

### Requirement 4: Source Transparency

**User Story:** As an Explorer, I want to know where every piece of information comes from and how current it is, so that I can decide how much to trust it before acting on it.

#### Acceptance Criteria

1. EVERY Entry SHALL display a Source Record containing: the originating organization's name, the direct URL to the source page, and the date the Entry was last verified by a Curator.
2. EVERY Context Indicator displayed in the Comparison View or Map View SHALL display its source organization, source URL, and publication or update date.
3. THE App SHALL display a global Data Sources and Limitations page listing all primary data sources used, the methodology for Entry selection and verification, known gaps in coverage, and the overall data freshness policy.
4. WHEN an Entry's time since last verification is greater than or equal to 180 days, THE App SHALL display a visible stale-data warning on that Entry's detail page.
5. IF a Curator marks an Entry as unverified or explicitly hides it, OR IF an automated Health Check records a confirmed broken URL (HTTP 404 or 410 after retry), THEN THE App SHALL hide that Entry from public Directory results and flag it for review in the Admin Interface. Indeterminate Health Check outcomes (403, 429, 5xx, timeout) SHALL NOT trigger automatic hiding.

---

### Requirement 5: Filtering Without Sensitive Data Collection

**User Story:** As an Explorer, I want to filter opportunities relevant to my situation without being asked to share sensitive personal information, so that I can use the tool safely and without risk.

#### Acceptance Criteria

1. THE App SHALL provide filtering by Borough, Category, Stage, and Cost without requiring user registration or login.
2. THE App SHALL not prompt Explorers to submit immigration status, income level, race, ethnicity, national origin, or Social Security Number at any point.
3. WHEN an Explorer selects filter values, THE App SHALL apply filters client-side or via stateless query parameters, retaining no personal data server-side from filter interactions.
4. THE App SHALL not set tracking cookies or collect personally identifiable information from Explorers beyond standard server access logs.
5. WHERE eligibility for a specific program is restricted by criteria such as income or age, THE App SHALL surface that information as a text note from the source organization on the Entry detail page, not as a user-submitted data point collected by the App.

---

### Requirement 6: Content Curation and Administration

**User Story:** As a Curator, I want an admin interface to add, edit, verify, and retire Directory Entries, so that the Directory remains accurate and trustworthy over time.

**V1 Scope Note:** The Admin Interface is designed for a single Curator in V1. Multi-user roles, invitations, and audit logs are explicitly out of scope for V1. The data model SHALL be designed to support future multi-user curation without requiring changes to the public UI.

#### Acceptance Criteria

1. THE Admin Interface SHALL require password-based authentication before granting access to any curation functions.
2. THE Admin Interface SHALL allow a Curator to create a new Entry with all required fields: program name, organization name, description, Category, Stage eligibility, Cost classification, Borough or service area, website URL, and verification date.
3. THE Admin Interface SHALL allow a Curator to edit any field of an existing Entry and record the new verification date on save.
4. THE Admin Interface SHALL allow a Curator to retire an Entry, which removes it from public Directory results while preserving the record in the database.
5. THE Admin Interface SHALL display a queue of Entries whose time since last verification is greater than or equal to 150 days, to prompt re-verification before the 180-day stale threshold is reached.
6. WHEN a Curator saves an Entry, THE Admin Interface SHALL validate that all required fields are populated and that the website URL is a syntactically valid URL before saving.
7. WHEN a Curator attempts to save an Entry with a missing required field or invalid URL, THE Admin Interface SHALL display a field-level error message identifying the specific problem without discarding the Curator's input.
8. THE Admin Interface SHALL allow a Curator to add and edit an optional list of free-text tags on an Entry, where an Entry MAY include zero or more tags.

---

### Requirement 7: Accessibility

**User Story:** As an Explorer with a disability, I want the App to work with assistive technologies and meet accessibility standards, so that I am not excluded from using it.

#### Acceptance Criteria

1. THE App SHALL conform to WCAG 2.1 Level AA for all public-facing pages.
2. THE App SHALL provide text alternatives for all non-decorative images, map markers, and chart elements.
3. THE App SHALL ensure all interactive controls — including search, filters, map markers, and navigation — are operable by keyboard alone without requiring a mouse or touch input.
4. THE App SHALL maintain a minimum color contrast ratio of 4.5:1 for normal text and 3:1 for large text and UI components, as defined by WCAG 2.1 Success Criterion 1.4.3 and 1.4.11.
5. WHEN a form validation error occurs, THE App SHALL announce the error to screen readers using ARIA live regions and associate each error message with its corresponding field.
6. THE App SHALL not use color as the sole means of conveying information in the Map View or Comparison View.

---

### Requirement 8: Mobile and Performance

**User Story:** As an Explorer using a smartphone, I want the App to load quickly and be easy to use on a small screen, so that I can access it from any device without frustration.

#### Acceptance Criteria

1. THE App SHALL render correctly and be fully functional on viewport widths from 320px to 1440px.
2. THE App SHALL achieve a Largest Contentful Paint (LCP) of 2.5 seconds or less on a simulated mid-range mobile device using a 4G connection, as measured by Google Lighthouse.
3. THE App SHALL achieve a Cumulative Layout Shift (CLS) score of 0.1 or less on initial page load.
4. THE App SHALL function correctly on the current stable versions of Chrome, Firefox, Safari, and Edge.
5. WHEN the App is loaded on a viewport narrower than 768px, THE App SHALL display a single-column layout for the Directory and Entry detail pages, with touch-friendly tap targets of at least 44×44 CSS pixels.
6. THE App SHALL not require any plugin, native app installation, or account creation for any public-facing feature.

---

### Requirement 9: Data Freshness Policy

**User Story:** As a Curator and as an Explorer, I want the App to have a clear, enforced policy for how often data is reviewed, so that the Directory does not silently become outdated.

#### Acceptance Criteria

1. THE App SHALL display a stale-data warning on an Entry's detail page when the time since its last verification is greater than or equal to 180 days.
2. THE Admin Interface SHALL surface Entries whose time since last verification is greater than or equal to 150 days, as defined in Requirement 6 Acceptance Criterion 5.
3. THE Data Sources and Limitations page SHALL state the verification cadence policy in plain language accessible to Explorers.
4. WHEN an Entry's source URL returns a 404 or other HTTP error at the time of a Curator's verification attempt, THE Admin Interface SHALL flag the Entry as unverified and remove it from public results until the Curator resolves or retires it.
5. THE App SHALL display a "data last updated" timestamp on the Directory index page reflecting the most recent Entry verification date across all published Entries.

---

### Requirement 10: V1 Seed Data

**User Story:** As a Curator, I want the Directory to launch with a meaningful, geographically spread set of verified Entries, so that the App is immediately useful to Explorers and representative of all five boroughs.

#### Acceptance Criteria

1. THE App SHALL launch with between 30 and 50 manually verified Directory Entries.
2. THE Seed Dataset SHALL include Entries associated with each of the five Boroughs where a qualifying program for that Borough can be identified.
3. THE App SHALL load initial Directory content from a Seed Dataset at V1 launch, which may be a structured local file (e.g., JSON or CSV) rather than a hosted database.
4. THE App's data model SHALL represent all Entry fields in a schema that can be migrated to a hosted database without requiring changes to the public UI or any public-facing API contract.
5. WHEN the Seed Dataset is loaded, THE App SHALL apply the same validation rules to seed Entries as to Curator-created Entries, rejecting any seed record that is missing a required field or contains a URL that is not syntactically valid per the WHATWG URL parse rules. THE App SHALL validate URL syntax only and SHALL NOT perform a reachability check as part of seed validation.
6. THE Seed Dataset record format SHALL support an optional tags field represented as an array of free-text strings, where a seed record MAY omit the tags field or provide an empty array.
7. THE App SHALL establish a seed Entry's live status through manual browser-based verification performed by the Curator at the time the record's last-verified date is set, and SHALL NOT establish live status through automated reachability checks during seed validation.

---

### Requirement 11: Automated Source Health Checks

**User Story:** As a Curator, I want the App to automatically check whether published source URLs are still reachable, so that broken links are surfaced for my review without requiring me to check each one manually.

#### Acceptance Criteria

1. THE App SHALL run a Health Check against every published Entry's source URL at least once every 7 days.
2. WHEN a Health Check receives an HTTP 404 or 410 response, THE App SHALL retry that URL once. IF the retry also returns 404 or 410, THEN THE App SHALL record the Entry's status as "confirmed broken," hide it from public Directory results, and surface it in the Admin Interface review queue. THE App SHALL never automatically delete an Entry.
3. WHEN a Health Check receives an HTTP 403 response, THE App SHALL record the status as "indeterminate — access blocked" and surface the Entry in the Admin Interface review queue, without hiding it from public results.
4. WHEN a Health Check receives an HTTP 429 response, THE App SHALL record the status as "indeterminate — rate limited" and surface the Entry in the Admin Interface review queue, without hiding it from public results.
5. WHEN a Health Check request results in a timeout or connection failure, THE App SHALL retry once. IF the retry also times out or fails, THEN THE App SHALL record the status as "transient failure" and surface the Entry in the Admin Interface review queue, without hiding it from public results.
6. WHEN a Health Check receives a 5xx response, THE App SHALL retry once. IF the retry also returns a 5xx, THEN THE App SHALL record the status as "transient server error" and surface the Entry in the Admin Interface review queue, without hiding it from public results.
7. THE App SHALL never automatically delete an Entry as a result of any Health Check outcome.
8. WHEN a Health Check succeeds (any 2xx response), THE App SHALL record the timestamp and HTTP response code of that successful check.
9. THE Admin Interface SHALL display each Entry's most recent Health Check status, the HTTP response code recorded, and the timestamp of the most recent successful check.
10. An Entry that is hidden from public results due to a confirmed broken URL (404/410) SHALL remain hidden until the Curator explicitly restores or retires it.

**Rationale Note:** A valid, live source URL may legitimately return HTTP 403 (access blocked) or HTTP 429 (rate limited) to an automated Health Check, because many provider sites block or throttle non-browser traffic. For this reason the App treats 403, 429, 5xx, timeouts, and connection failures as indeterminate rather than broken, and only HTTP 404/410 (after one retry) trigger automatic hiding. This distinguishes automated syntax-plus-reachability signals from the manual, browser-based live verification performed by the Curator.

---

## Non-Functional Requirements

### Performance
- THE App SHALL serve all public pages with a Time to First Byte (TTFB) of 500ms or less under normal load.
- THE App SHALL remain available 99% of measured uptime on a monthly basis.

### Security
- THE Admin Interface SHALL be served exclusively over HTTPS.
- THE App SHALL sanitize all user-supplied search and filter inputs to prevent injection attacks before processing them.
- THE Admin Interface SHALL implement CSRF protection on all state-changing requests.

### Privacy
- THE App SHALL not sell, share, or transmit Explorer interaction data to third-party advertising or tracking platforms.
- THE App SHALL comply with applicable NYC and New York State privacy guidelines for public digital services.

---

## Out of Scope for V1

The following are explicitly excluded from V1 to maintain scope and avoid unsupported claims:

- A live general job board or real-time job listings
- Public-benefits eligibility calculators or advice (e.g., SNAP, Medicaid)
- Private paid courses unless a substantial free pathway is offered
- A composite social-mobility score or any multi-indicator index
- Geographic coverage outside the five NYC boroughs
- User accounts, saved searches, or personalized profiles
- Collection of sensitive personal data (immigration status, income, race, ethnicity)
- Employer-side or program-provider-facing features (self-submission portal)
- Native mobile apps (iOS/Android); the web app must work on mobile browsers
- Push notifications or email alerts
- Multi-language support (V1 is English only; localization architecture is recommended for V2)
- Multi-user admin roles, role-based permissions, or user invitations for the Admin Interface
- Audit logs of Curator actions
- Provider self-submission portal or any external-facing content submission workflow

---

## Key Product and Data Risks

| Risk | Category | Mitigation in V1 |
|---|---|---|
| Directory becomes stale and misleads users | Data quality | 180-day verification policy; stale-data warning on overdue Entries |
| Resource Density map implies causality about social mobility | Framing | Mandatory disclaimer on Map View; no composite scores |
| Eligibility data paraphrased inaccurately | Data accuracy | Display eligibility as direct text from source organization |
| Low coverage of Staten Island and outer-borough neighborhoods | Coverage gap | Coverage gap disclosed on Data Sources page; accessible list alternative on Map View for Entries without verified coordinates |
| Explorer interprets absence of listed programs as absence of opportunity | Misinterpretation | Explicit plain-language warnings on Map View and Comparison View |
| Source URLs go dead between verification cycles | Link rot | Admin queue at 150 days; auto-flag on HTTP error; stale warning at 180 days; weekly automated Health Checks with one retry before flagging |
| Admin interface compromised, corrupting Directory | Security | HTTPS-only, authentication, CSRF protection on Admin Interface |
| Entry lacks verified coordinates, cannot be plotted accurately | Data quality | Entry shown in the accessible list alternative with its borough as text; never placed at an approximated or centroid point |
| Health Check false positives hide valid Entries due to transient server errors | Source health automation | Only HTTP 404/410 (after one retry) trigger automatic hiding; 403, 429, 5xx, timeouts, and connection failures surface in admin queue without hiding; curator must explicitly hide or retire for all indeterminate statuses |
| Health Check retry logic fails silently, leaving broken URLs in public results | Source health automation | Health Check status, HTTP response code, and last successful check timestamp are recorded and visible in Admin Interface for all published Entries |
| V1 Seed Dataset contains invalid or outdated records at launch | Data quality | Same validation rules applied to seed records as to Curator-created Entries; rejected records logged before launch |
| Seed data model incompatible with future hosted database | Architecture | Entry schema designed to migrate to hosted database without changing public UI or API contract |
