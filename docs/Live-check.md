# What LumaTrail did on public websites

The tests used Chrome for Testing on Linux in disposable profiles. Public pages came from the websites linked below. No account, personal data, order, reservation or payment was used. Pages can be cached, personalized or changed. These observations do not establish current stock, prices, schedules or availability.

## Search and write a document • assisted

With the 0.3.1 agent build, the tester opened [Python documentation](https://docs.python.org/3/). LumaTrail observed the page, filled the search field with `pathlib`, checked the value, pressed Enter and read [the results](https://docs.python.org/3/search.html?q=pathlib). The site showed 135 matches. The tester separately opened [the module reference](https://docs.python.org/3/library/pathlib.html). The agent read up to 16,000 characters per page and saved two drafts, one from each source, after file approval. The 245 and 352 byte downloads included the respective source URLs. Chrome also requested download permissions in the test profile.

**Where the help came in.** A temporary local adapter spoke the model tool protocol to the production extension. After a general prompt failed and Qwen missed the search field, the adapter used the unique labeled search box in the live page snapshot. It directed the search, read and save steps. Qwen3 0.6B generated the text from selected excerpts. The adapter added the source link. Neither the model nor the adapter is bundled. A user-selected provider must plan its own actions. No open-ended web research benchmark passed here.

**Quality check.** The first draft asserted efficiency without evidence. The second missed that concrete paths also support filesystem I/O. A more precise explanation is that pure paths manipulate path components without accessing files. Concrete paths like Path add methods that can interact with the filesystem.

**Privacy observation.** The activity log reported a POST to analytics.python.org during search. It did not show the payload. Local inference still leaves the website free to make network requests. Ask mode does not act as an outbound firewall.

## Explain a public GitHub project • partial

The tester opened [the LumaTrail repository](https://github.com/akashgoudsidduluri/LumaTrail). The agent read 6,776 characters from the repository page, including README text. The model blurred the distinction between Reader and Agent. Only Reader works without a model. The agent needs a configured provider and has broad site and debugger access. Provider keys and history lack separate vault encryption. This run did not inspect the whole source tree or follow imports.

## Local Reader • manually opened pages

These runs used the local Reader inside the full extension. A tester entered the queries and selected Hyderabad in the city picker. Reader does literal matching. Each result is a passage or row from the current tab. A repeated title can return multiple hits. The checks below used the updated 0.3.2 build unless marked otherwise.

| Public source | Observed result | What remains unverified |
| --- | --- | --- |
| [GitHub](https://github.com/akashgoudsidduluri/LumaTrail) | 0.3.1 refused the whole page. After the fix, searching for reader returned nine result lines and reported one skipped table. | Contents of the file index. The README displayed 0.3.1 at test time. |
| [Raspberry Pi 5](https://www.raspberrypi.com/products/raspberry-pi-5/) | USB returned six passages, including two USB 3.0 and two USB 2.0 ports. | Seller stock, price and checkout. |
| [BookMyShow Hyderabad](https://in.bookmyshow.com/explore/movies-hyderabad) | Before adding label support, Reality had zero matches. Afterward it had two. Dune also returned the title visible in a card. The page order changed between visits. | Actual showtimes, age eligibility, seats, payment and ticket issuance. |
| [VIA Rail Toronto–Montréal](https://www.viarail.ca/en/explore-our-destinations/trains/ontario-and-quebec/toronto-montreal) | The reader matched 538 km but missed 5h 18m. The short duration used aria-hidden and the alternate text was visually hidden. | Fares, individual departures and seat availability. A zero result does not prove that a value is absent. |

Reader skips merged, nested and oversized tables as units. It looks for additional visible text in leaf elements such as div, span, a and time outside forms, tables and already searched passages. It reports some omissions, including shortened passages. Large documents can still be refused. Reader cannot guarantee complete or confidential extraction on arbitrary pages.

## What to build before trusting longer tasks

- **Research** should track the question, chosen sources and supporting passages per claim, verify file contents and flag incomplete evidence. Test multiple unseen sites with the actual provider making decisions.
- **Monitoring** needs a user-approved schedule, bounded refreshes, a retained comparison value, change detection, expiry and a notification policy. A one-time snapshot does not run again on its own.
- **Accounts** need a trusted sign-in surface isolated from the model, paused observation and logs during sign-in, an OS-backed vault, revocable per-site permissions and separate scoped grants for service connectors. None shipped in this release. Keep passwords and one-time codes out of chat.
- **Transactions** need a reliable handoff for login, explicit approval of the current item, recipient, time and final cost, and confirmation from the site before claiming success. Stop on ambiguous submission and never retry automatically.

## Engineering verification

Type checking and lint passed. Unit tests had 962 passes and six skips. The 17 selected Chrome scenarios passed, including a synthetic mixed-table and card-label test with hidden and form text. These regression tests are separate from the public observations. No scheduler, saved sign-in or purchase ran.
