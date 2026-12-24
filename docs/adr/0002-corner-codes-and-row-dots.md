# 2. Corner codes find the page, row dots prove it is flat

Status: accepted, 2026-12-24

## Context

Four QR codes identify the page and fix its angle. Our curl test then showed a silent failure: a page bulging 9 mm in the middle still fits its corners perfectly, so ink would be read against the wrong cell.

## Decision

Print a black dot at both ends of every row. After straightening the page, look for each dot where it should be. Small offsets correct that row; if neither dot is within 4 mm, reject the photo. Three of the four corner codes are required.

One function, `layoutSheet`, places everything for both the printer and the reader.

## Consequences

- Gentle curl is corrected (tested at 3 mm) and strong curl is refused (tested at 9 mm).
- A photo may cut off one corner, because one dot per row is enough.
- Changing the layout breaks pages already printed. The `IM1` prefix in each code leaves room for a second version.
