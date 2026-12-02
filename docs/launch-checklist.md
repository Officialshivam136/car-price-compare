# Launch checklist

These steps need people. None has been done. The software for each phase exists; the gate for
each phase is still open.

## Phase 0: validate with dealers

- [ ] Agree how many Bijnor dealers to ask
- [ ] Send each the request and [quote form](quote-form.md)
- [ ] Record replies in [phase0-results.md](phase0-results.md)
- [ ] Founder decides go or no-go

**Gate:** at least 2 dealers return a full itemised quote for a named chassis, with a validity
date, and confirm the price is binding. If not, stop.

## Phase 1: check the build

- [ ] Run one request with the two fake dealers
- [ ] Compare the same quotes by hand and check the ranking matches

**Gate:** a buyer finishes a request, and the founder's hand comparison agrees.

## Phase 2: live pilot in Bijnor

- [ ] Fill in `src/lib/business.ts`, and have the privacy notice and the meaning of "binding"
      legally checked, before collecting real buyers' details
- [ ] Confirm the model list for each brand with its local dealers (`src/lib/catalogue.ts`)
- [ ] Deploy (see [README](../README.md#deploy-to-vercel)) with email set up
- [ ] Leave `ENABLE_TEST_LINKS` unset
- [ ] Add real dealers in the admin page, marking authorised status
- [ ] If test dealers were seeded, untick "Receives new requests" on each
- [ ] Send one request to a real inbox you control and confirm both emails arrive
- [ ] Test with one real dealer, then compare the stored quote (admin request page) with the
      dealer's written copy

| Field | Stored in app | Dealer's written copy | Match |
| --- | --- | --- | --- |
| Chassis number | | | |
| Manufacturing date | | | |
| Stock location | | | |
| Delivery date | | | |
| Valid until | | | |
| Each price line | | | |
| All-in total | | | |

**Gate:** buyers complete the flow with real quotes from at least one dealer, and the founder
confirms the stored data matches the dealer's copy.

## Phase 3: second city

- [ ] Add the city's dealers in the admin page (no code change)
- [ ] Run one buyer request there, end to end
- [ ] Every major brand is built in, ahead of the PDF's condition for a second brand: check
      the quote format holds for each brand that has dealers

**Gate:** the new city goes live using only the admin page and the same quote form.
