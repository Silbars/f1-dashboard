# Team garage sidebar

Approved in conversation on 2026-12-26.

## Why

The pages use team colours, cars and driver photos; the sidebar is still a plain grey list, and the
team livery, its one distinctive feature, is a small dropdown at the bottom.

## Approaches considered

| Sidebar          | Trade-off                                                    |
| ---------------- | ------------------------------------------------------------ |
| **Team garage**  | Picked. Matches the cards on the pages; the loudest option.  |
| Racing line      | A car drives along a track to the open page; adds no facts.  |
| Timing tower     | Top six on every page; repeats Home and needs a tall screen. |
| Live links       | A fact under each link; busiest, and loads more data.        |

| Team picker      | Trade-off                                                    |
| ---------------- | ------------------------------------------------------------ |
| **Team menu**    | Picked. Every team by logo and name; one extra click.        |
| Car by car       | Arrows under the car; up to six clicks to reach a team.      |
| Logo row         | One click; small, unnamed logos that are always on show.     |

## Design

- The sidebar takes the team's colours, dot pattern, logo and car. A quiet, darker highlight marks the
  open page and slides between links.
- From tablet width up, the team colours fill the window and the page is a rounded panel floating on
  them, with no line between it and the sidebar (after a Hermes Agent screenshot). The page scrolls
  inside the panel: new pages open at the top, and Back returns to the same place.
- The team name at the top opens the team menu. Picking a team closes it, fades the colours and
  drives the new car in. The choice is remembered; until then the favourite team decides.
- Links use the Formula 1 font of the cards and solid Phosphor symbols ("F1 broadcast", picked over racing
  symbols, pit board, two-tone, speed italic and retro arcade).
- No team: F1 red, the F1 badge, "Dashboard" and no car.
- Collapsed: the logo and page icons, on a darker paint with a light highlight. The logo opens the same menu beside the sidebar.
- Phone: the top bar takes the team colours, and its team name opens the menu.
- Short screens hide the car, so the links fit.
- The menu works by keyboard, reduced motion stops the movement, and a logo or car that fails to load
  leaves the team's initial and colour.

## Not changing

Page names, their order, routes, and the server. The symbols add one dependency, `@phosphor-icons/react`.
