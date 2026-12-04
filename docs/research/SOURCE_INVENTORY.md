# NYC youth work and free career training: source inventory

Checked **2026-12-03**. Scope: public sources relevant to New Yorkers ages 16–24. This is a source audit, not a list of currently open applications. `UNVERIFIED` means the inspected URL did not establish the fact; it must not be inferred from another page or an earlier cohort. A stated date is tied to its stated cohort. In the field notes, “absent” means no value or link was visible on the inspected source, not proof that the program has no such requirement.

## Access and terms key

The access/terms code in every entry refers to the **exact host and path** in this table. A robots allowance is permission to request a path as a crawler, not a license to republish page content. Keep requests slow, identify the client, cache responses, and link users to the source.

| Code     | `robots.txt` check on 2026-12-03                                                                                                                                                                                                                                                                                                                 | Terms of use check on 2026-12-03                                                                                                                                                                                                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **NYC**  | [`www.nyc.gov/robots.txt`](https://www.nyc.gov/robots.txt): `User-agent: *; Disallow: /html/misc/`; listed DYCD and Jobs NYC paths are not excluded. The `home4.nyc.gov` alias returned the same rule.                                                                                                                                           | [NYC.gov terms](https://www.nyc.gov/main/terms-of-use?browserOnly=true) apply to subpages; lawful use, no disruption of servers, City ownership of page material. No blanket republication license established.                                                                                |
| **OD**   | [`data.cityofnewyork.us/robots.txt`](https://data.cityofnewyork.us/robots.txt): `Crawl-delay: 1`; excludes specified browse queries, OData, login, tiles, and other paths, **not** `/resource/{id}.csv` or `.json`.                                                                                                                              | [Open Data terms](https://data.cityofnewyork.us/stories/s/Terms-of-Use/k9k7-3cje/) cover data feeds and refer to NYC.gov terms; the City's [FAQ](https://www.nyc.gov/opendata/get-started/FAQs) says open data has no use restrictions. Dataset accuracy and update timing are not guaranteed. |
| **KCC**  | [`www.kbcc.cuny.edu/robots.txt`](https://www.kbcc.cuny.edu/robots.txt): excludes internal/resource/migration paths, not `/cewd/index.html`.                                                                                                                                                                                                      | No site-wide terms for this page were located in the inspected page/search results: **UNVERIFIED**.                                                                                                                                                                                            |
| **BPL**  | [`www.bklynlibrary.org/robots.txt`](https://www.bklynlibrary.org/robots.txt): public program paths allowed; `Crawl-delay: 30`; search, account, and certain other paths excluded. It also declares `ai-train=no`.                                                                                                                                | No explicit reuse/automation terms for these pages were located: **UNVERIFIED**.                                                                                                                                                                                                               |
| **NYPL** | [`www.nypl.org/robots.txt`](https://www.nypl.org/robots.txt) returned an HTML anti-bot page with `noindex,nofollow`, not a readable robots policy. Direct request to the program URL also returned an anti-bot interstitial.                                                                                                                     | **UNVERIFIED**; no terms page successfully inspected. Treat automated access as unavailable pending owner guidance.                                                                                                                                                                            |
| **QPL**  | [`www.queenslibrary.org/robots.txt`](https://www.queenslibrary.org/robots.txt) was readable and excludes Drupal internals/admin/search paths; the job/business path is not listed. The program URL itself failed in both web open and direct fetch. `info.queenslibrary.org/robots.txt` could not be resolved from the direct fetch environment. | **UNVERIFIED** for both hosts.                                                                                                                                                                                                                                                                 |
| **DD**   | [`discoverdycd.dycdconnect.nyc/robots.txt`](https://discoverdycd.dycdconnect.nyc/robots.txt) returned the application's HTML shell rather than robots directives.                                                                                                                                                                                | A discoverDYCD-specific terms page or public API policy was **UNVERIFIED**. Do not crawl its application endpoints on this evidence.                                                                                                                                                           |
| **BW**   | [`bronxworks.org/robots.txt`](https://bronxworks.org/robots.txt): `User-agent: *; Disallow:` (no excluded paths).                                                                                                                                                                                                                                | No explicit reuse/automation terms located: **UNVERIFIED**.                                                                                                                                                                                                                                    |
| **HSS**  | [`www.henrystreet.org/robots.txt`](https://www.henrystreet.org/robots.txt): generic `Allow: /`, `Crawl-delay: 5`; named bots including GPTBot and ClaudeBot are denied.                                                                                                                                                                          | No explicit reuse/automation terms located: **UNVERIFIED**. A production crawler must honor any matching named-bot block.                                                                                                                                                                      |

## Sources inspected

Every record below was checked on **2026-12-03**. Field order is deadline; age; pay/cost; schedule; location; apply URL; required documents. “Partial” means the source gives a program-wide summary, a link to a separate detail page, or a value for only some listed offerings.

### 1. DYCD Summer Youth Employment Program (SYEP)

- **Owner / canonical URL / format:** NYC Department of Youth and Community Development (DYCD); [About SYEP](https://www.nyc.gov/site/dycd/services/jobs-internships/about-syep.page); HTML.
- **Fields:** **Deadline:** 2026 application deadline March 13, 2026; page says no further applications may be submitted. **Age:** 14–24 overall; paid worksite experiences specifically 16–24. **Pay/cost:** paid, no wage amount; cost absent. **Schedule:** summer, duration absent on this page. **Location:** NYC five boroughs; particular worksite absent. **Apply URL:** only a [status link](https://application.nycsyep.com/) remains; a currently usable application URL is **UNVERIFIED**. **Documents:** absent.
- **Update pattern:** seasonal application page; its 2026 closure notice must be replaced or rechecked for each new season. **Access/terms:** NYC. **Difficulty:** **2/5** — plain HTML, but multiple service options and seasonal state need careful parsing. [Evidence](https://www.nyc.gov/site/dycd/services/jobs-internships/about-syep.page).

### 2. DYCD Ladders for Leaders

- **Owner / canonical URL / format:** DYCD; [2026 participant FAQ](https://www.nyc.gov/assets/dycd/downloads/pdf/Ladders_for_Leader_2026_FAQS.pdf); PDF. The [program landing page](https://www.nyc.gov/site/dycd/families/nyc-ladders-for-leaders.page) was also opened.
- **Fields:** **Deadline:** absent in the FAQ. **Age:** FAQ says 16–24 and rising senior/college student; the landing page says 16–21, a **conflict** requiring current DYCD clarification before filtering. **Pay/cost:** at least $16.50/hour for the 2026 FAQ; no participation fee, participant covers meals/transportation. **Schedule:** six weeks, 25–40 hours/week, up to 30 hours of pre-employment workshops. **Location:** NYC employer sites across five boroughs, no specific placement. **Apply URL:** [application.nycsyep.com](https://application.nycsyep.com/) printed in FAQ; current availability **UNVERIFIED**. **Documents:** FAQ lists prior work/volunteer experience; landing page mentions essay and résumé, but a document checklist is absent from the FAQ.
- **Update pattern:** yearly PDF variant; 2026 values must expire with that cohort. **Access/terms:** NYC. **Difficulty:** **3/5** — PDF extraction plus conflicting age ranges across official pages. [FAQ evidence](https://www.nyc.gov/assets/dycd/downloads/pdf/Ladders_for_Leader_2026_FAQS.pdf).

### 3. DYCD Work, Learn & Grow (WLG)

- **Owner / canonical URL / format:** DYCD; [WLG page](https://www.nyc.gov/site/dycd/services/jobs-internships/work-learn-grow-employment-program.page); HTML.
- **Fields:** **Deadline:** absent. **Age:** 16–20 overview; CareerReady 16–19 and Special Initiatives 16–20 as of October 26, 2026. **Pay/cost:** paid, amount and cost absent. **Schedule:** 22 weeks. **Location:** NYC; exact provider/worksite absent, with a provider finder link. **Apply URL:** [WLG application](https://worklearngrow.yepsonline.org/) for CareerReady; Special Initiatives applicants are told to contact their SYEP provider. **Documents:** a “Document Checklist” link is present, but document names are absent from this page.
- **Update pattern:** program page refreshed with 2026 eligibility, likely school-year cohort. **Access/terms:** NYC. **Difficulty:** **3/5** — two eligibility tracks and linked, rather than embedded, documents. [Evidence](https://www.nyc.gov/site/dycd/services/jobs-internships/work-learn-grow-employment-program.page).

### 4. DYCD Train & Earn

- **Owner / canonical URL / format:** DYCD via Jobs NYC; [Train & Earn](https://www.nyc.gov/employment/programs/train-earn); HTML.
- **Fields:** **Deadline:** absent. **Age:** 16–24. **Pay/cost:** job training described; pay amount and free/cost status absent on this page. **Schedule:** provider-dependent, no dates/hours. **Location:** NYC residency; provider sites linked, not listed here. **Apply URL:** “Enroll now” and provider-directory links, but no single universal application form established. **Documents:** absent.
- **Update pattern:** undated rolling service page; recheck provider details before publishing a cohort. **Access/terms:** NYC. **Difficulty:** **2/5** — structured HTML, but provider-specific facts require another source. [Evidence](https://www.nyc.gov/employment/programs/train-earn).

### 5. DYCD Advance & Earn

- **Owner / canonical URL / format:** DYCD via Jobs NYC; [Advance & Earn](https://www.nyc.gov/employment/programs/advance-earn); HTML.
- **Fields:** **Deadline:** absent. **Age:** 16–24. **Pay/cost:** paid internships for some tracks; wage and free/cost status absent here. **Schedule:** six-month commitment; provider-specific timetable. **Location:** NYC residency; no specific provider location on this page. **Apply URL:** provider-directory and participant-interest-form links plus an “Apply” control; application endpoint not confirmed by opening it. **Documents:** absent.
- **Update pattern:** undated program overview; provider cohorts change separately. **Access/terms:** NYC. **Difficulty:** **2/5** — ordinary HTML, but track-specific pay and enrollment require a second source. [Evidence](https://www.nyc.gov/employment/programs/advance-earn).

### 6. discoverDYCD

- **Owner / canonical URL / format:** DYCD; [public program search](https://discoverdycd.dycdconnect.nyc/programme-public); JavaScript-rendered HTML shell. The [official resource description](https://www.nyc.gov/site/dycd/services/discoverDYCD-resources.page) was also opened.
- **Fields:** **Deadline, age, pay/cost, schedule, required documents:** **UNVERIFIED** from the opened search URL (no readable program records). **Location:** the official description says search by borough, neighborhood, or ZIP and shows a map; record-level location **UNVERIFIED**. **Apply URL:** official description says users can search/apply; record-level links **UNVERIFIED**.
- **Update pattern:** likely live search, but refresh frequency **UNVERIFIED**. **Access/terms:** DD. **Difficulty:** **5/5** — client-rendered records, no verified public API or robots directives. [Opened search](https://discoverdycd.dycdconnect.nyc/programme-public); [official description](https://www.nyc.gov/site/dycd/services/discoverDYCD-resources.page). **Do not ingest until access method and terms are verified.**

### 7. SBS Workforce1

- **Owner / canonical URL / format:** NYC Department of Small Business Services (SBS) via Jobs NYC; [Workforce1](https://www.nyc.gov/employment/programs/workforce1); HTML.
- **Fields:** **Deadline:** absent. **Age:** 18+; some specialized services for out-of-school/out-of-work youth 18–24. **Pay/cost:** services and training described as free; no paid placement wage. **Schedule:** appointments generally weekdays 9 a.m.–5 p.m.; weekly workshops, varying by center. **Location:** 18 centers across five boroughs, individual addresses absent here. **Apply URL:** “Enroll now” link; destination not independently opened. **Documents:** absent.
- **Update pattern:** ongoing service page, no stated update cadence. **Access/terms:** NYC. **Difficulty:** **2/5** — HTML, but it describes a service network rather than individual openings. [Evidence](https://www.nyc.gov/employment/programs/workforce1).

### 8. NYC Open Data: DYCD Contracts

- **Owner / canonical URL / format:** DYCD provides data; NYC Open Data publishes it; [dataset page](https://data.cityofnewyork.us/City-Government/Department-of-Youth-and-Community-Development-DYCD/graj-69em), [CSV endpoint](https://data.cityofnewyork.us/resource/graj-69em.csv?$limit=2); CSV/API. The CSV endpoint returned HTTP 200 and headers including `major_program`, `provider`, `contract_status`, `term_start_date`, `term_end_date`, and `fiscal_year`.
- **Fields:** **Deadline:** absent (contract dates are **not** application deadlines). **Age:** absent. **Pay/cost:** absent (funding amounts are **not** participant pay). **Schedule:** absent (contract term is **not** a participant schedule). **Location:** provider name, no participant site address. **Apply URL:** absent. **Documents:** absent.
- **Update pattern:** catalog says annual; metadata/data last updated March 9, 2026 at inspection. **Access/terms:** OD. **Difficulty:** **1/5** — stable CSV and clear columns, but contracts must never be labeled as open programs. [Dataset evidence](https://data.cityofnewyork.us/City-Government/Department-of-Youth-and-Community-Development-DYCD/graj-69em).

### 9. NYC Open Data: SYEP participation by NYCHA development

- **Owner / canonical URL / format:** DYCD provides data; NYC Open Data publishes it; [dataset page](https://data.cityofnewyork.us/Social-Services/Summer-Youth-Employment-Program-SYEP-for-NYCHA-Res/acek-a5z6), [JSON endpoint](https://data.cityofnewyork.us/resource/acek-a5z6.json?$limit=1); API/CSV export. The JSON endpoint returned HTTP 200 with `year`, `nycha_development`, application/enrollment counts, and `average_wage_of_residents`.
- **Fields:** **Deadline, age, schedule, apply URL, documents:** absent. **Pay/cost:** historical average wage, **not** current offer pay; cost absent. **Location:** NYCHA development, not a specific job site.
- **Update pattern:** catalog says annual; data/metadata last updated December 2, 2025 at inspection. **Access/terms:** OD. **Difficulty:** **1/5** technically, but poor match for live opportunities because records are historical aggregates. [Dataset evidence](https://data.cityofnewyork.us/Social-Services/Summer-Youth-Employment-Program-SYEP-for-NYCHA-Res/acek-a5z6).

### 10. CUNY Kingsborough free workforce training

- **Owner / canonical URL / format:** Kingsborough Community College, CUNY; [Free Workforce Training Programs](https://www.kbcc.cuny.edu/cewd/index.html); HTML.
- **Fields:** **Deadline:** absent for the listed programs. **Age:** varies by offering; Network+ 18+, Fatherhood Academy 18–30, culinary cannabis 21+. **Pay/cost:** free to eligible participants for identified offerings; marine pathway mentions travel stipend. **Schedule:** some durations or online/in-person modes (Fatherhood 10/16 weeks); exact course dates often absent. **Location:** campus address and some room details, other offerings online. **Apply URL:** per-program registration links for some offerings, others contact-only. **Documents:** marine pathway specifies passport; other offerings have eligibility/assessment requirements, so coverage is partial.
- **Update pattern:** multi-program catalog page with no explicit revision cadence; individual offerings can age independently. **Access/terms:** KCC. **Difficulty:** **3/5** — multiple programs in one page and uneven field coverage. [Evidence](https://www.kbcc.cuny.edu/cewd/index.html).

### 11. NYPL Career Services

- **Owner / canonical URL / format:** New York Public Library; [Career Services](https://www.nypl.org/education/adults/career-services); HTML but direct opening failed with an anti-bot page. The library's [2026 Connections PDF](https://www.nypl.org/sites-drupal/default/files/2026-02/NYPL_JPS_Connections_2026.pdf) mentions career advice, résumé support, workshops, and two library locations, but it is a separate source.
- **Fields on canonical URL:** **Deadline, age, pay/cost, schedule, location, apply URL, documents: UNVERIFIED** because the program page could not be read. Do not transplant the PDF's details into the page record.
- **Update pattern:** **UNVERIFIED**. **Access/terms:** NYPL. **Difficulty:** **5/5** — anti-bot response and no readable robots policy. [Attempted URL](https://www.nypl.org/education/adults/career-services).

### 12. Brooklyn Public Library LevelUP

- **Owner / canonical URL / format:** Brooklyn Public Library; [LevelUP](https://www.bklynlibrary.org/business/levelup); HTML.
- **Fields:** **Deadline:** Fall 2026 applications July 25–September 15, 2026; page says closed. **Age:** 18+; Brooklyn resident and BPL card required. **Pay/cost:** free training; no participant wage shown. **Schedule:** 10-week hybrid cohort, evening class twice weekly, with dated information sessions. **Location:** Brooklyn / Central Library for an in-person session; cohort location partial. **Apply URL:** closed application link to Airtable. **Documents:** résumé required.
- **Update pattern:** cohort/seasonal page; refresh before a new intake. **Access/terms:** BPL. **Difficulty:** **3/5** — good structure, but old application dates coexist with a closed status and robots requires 30-second delay. [Evidence](https://www.bklynlibrary.org/business/levelup).

### 13. Queens Public Library Job & Business Academy

- **Owner / canonical URL / format:** Queens Public Library; attempted [job/business page](https://www.queenslibrary.org/programs-activities/job-business), HTML, which failed to open. An alternate [JBA information page](https://info.queenslibrary.org/jba/) opened and describes counseling, technology training, workshops, and online learning; it is an informational/marketing page rather than a dated intake.
- **Fields on attempted canonical URL:** **Deadline, age, pay/cost, schedule, location, apply URL, documents: UNVERIFIED**. On the alternate page, only broad service types are published; no dated class record or application details were established.
- **Update pattern:** **UNVERIFIED**; alternate page footer says © 2018, which is not evidence of a current cohort. **Access/terms:** QPL. **Difficulty:** **5/5** — canonical page failed and alternate page lacks record fields. [Attempted page](https://www.queenslibrary.org/programs-activities/job-business); [alternate](https://info.queenslibrary.org/jba/).

### 14. BronxWorks provider PDF

- **Owner / canonical URL / format:** BronxWorks; [June 2026 newsletter](https://bronxworks.org/wp-content/uploads/2026/06/BronxWorks-June-2026-Newsletter.pdf); PDF.
- **Fields:** **Deadline, age, wage/cost, schedule, apply URL, documents:** absent in the SYEP item. **Pay/cost:** says paid employment but gives no amount. **Location:** Bronx youth and a pre-program job fair, no worksite address. This PDF reports an event, **not** an open intake. Its separate [youth-workforce page](https://bronxworks.org/our-services/workforce-development/youth-workforce-programs/) has program details and a 2026 application window, but those are not fields of this PDF.
- **Update pattern:** dated monthly newsletter, retrospective. **Access/terms:** BW. **Difficulty:** **4/5** — PDF is machine-readable but not an opportunity record. [PDF evidence](https://bronxworks.org/wp-content/uploads/2026/06/BronxWorks-June-2026-Newsletter.pdf).

### 15. Henry Street Settlement provider PDF

- **Owner / canonical URL / format:** Henry Street Settlement; [employment programs poster](https://www.henrystreet.org/wp-content/uploads/2023/01/Employment-PROGRAMS-OAC-poster-Fall-22-32-%C3%97-45-in.pdf); PDF.
- **Fields:** **Deadline:** absent. **Age:** youth employment section says 14–24; GED section says 18+. **Pay/cost:** absent; specific program costs/wages **UNVERIFIED**. **Schedule:** absent. **Location:** absent. **Apply URL:** program website URLs printed, but no direct application form. **Documents:** absent. The poster mentions “Work Progress (WPP)” but does **not** establish that it still exists in 2026.
- **Update pattern:** static Fall 2022 poster; stale for live availability. **Access/terms:** HSS. **Difficulty:** **4/5** — extractable PDF with multiple programs and old information. [PDF evidence](https://www.henrystreet.org/wp-content/uploads/2023/01/Employment-PROGRAMS-OAC-poster-Fall-22-32-%C3%97-45-in.pdf).

## Field coverage matrix

`P` = published in inspected source; `M` = partial, generic, old-cohort, or linked rather than a complete record-level value; `A` = absent from inspected content; `U` = URL could not be read, so unverified. A named program may have more information elsewhere; this matrix assesses the **specific source listed above**. `Pay/cost` counts explicit paid/free status as partial when the amount is missing. `Apply` counts a generic enrollment/provider/contact link as partial.

| # / source              | Deadline | Age | Pay/cost | Schedule | Location | Apply URL | Documents |
| ----------------------- | :------: | :-: | :------: | :------: | :------: | :-------: | :-------: |
| 1 SYEP                  |    P     |  P  |    M     |    M     |    M     |     M     |     A     |
| 2 Ladders FAQ           |    A     |  P  |    P     |    P     |    M     |     P     |     A     |
| 3 WLG                   |    A     |  P  |    M     |    P     |    M     |     M     |     M     |
| 4 Train & Earn          |    A     |  P  |    A     |    M     |    M     |     M     |     A     |
| 5 Advance & Earn        |    A     |  P  |    M     |    M     |    M     |     M     |     A     |
| 6 discoverDYCD          |    U     |  U  |    U     |    U     |    M     |     U     |     U     |
| 7 Workforce1            |    A     |  P  |    P     |    M     |    M     |     M     |     A     |
| 8 DYCD contracts CSV    |    A     |  A  |    A     |    A     |    M     |     A     |     A     |
| 9 SYEP NYCHA JSON       |    A     |  A  |    M     |    A     |    M     |     A     |     A     |
| 10 CUNY Kingsborough    |    A     |  M  |    M     |    M     |    M     |     M     |     M     |
| 11 NYPL Career Services |    U     |  U  |    U     |    U     |    U     |     U     |     U     |
| 12 BPL LevelUP          |    P     |  P  |    P     |    M     |    M     |     M     |     P     |
| 13 QPL Job & Business   |    U     |  U  |    U     |    U     |    U     |     U     |     U     |
| 14 BronxWorks PDF       |    A     |  A  |    M     |    A     |    M     |     A     |     A     |
| 15 Henry Street PDF     |    A     |  M  |    A     |    A     |    A     |     M     |     A     |

## First pipeline recommendation

These **four** sources cover **HTML, PDF, and CSV**. Their specific paths are not excluded by the inspected robots rules; the Open Data feed has explicit public-data reuse terms. For the other pages, automated _fetching of the listed public paths_ is supported by robots, while full-text redistribution rights were not established. Store concise extracted facts, source URL, observed date, and cohort year; send users to the owner to apply. Do not submit applications or enter account-only areas automatically.

1. **[DYCD SYEP HTML](https://www.nyc.gov/site/dycd/services/jobs-internships/about-syep.page):** authoritative seasonal deadline and 16–24 paid-work signal, with simple HTML and a clearly closed 2026 state to test status handling.
2. **[DYCD Ladders 2026 PDF](https://www.nyc.gov/assets/dycd/downloads/pdf/Ladders_for_Leader_2026_FAQS.pdf):** adds a PDF parser and explicit pay, schedule, cost, and apply fields; hold age filtering for human review because the landing page conflicts.
3. **[NYC Open Data DYCD contracts CSV](https://data.cityofnewyork.us/resource/graj-69em.csv):** an officially supported machine-readable provider seed with annual metadata; use contract rows only to discover organizations, never as live opportunities.
4. **[CUNY Kingsborough training HTML](https://www.kbcc.cuny.edu/cewd/index.html):** adds multiple free training options for eligible adults 18–24, with per-program eligibility and application links that can be split into records.

**Deferred:** discoverDYCD lacks a verified public access policy/API; NYPL's page blocks direct retrieval; QPL's target page failed; provider newsletters/posters are retrospective or stale. BPL LevelUP is a strong later HTML source once its 30-second crawl delay and cohort-close handling are implemented.
