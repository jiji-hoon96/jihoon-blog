---
emoji: 📅
title: 'Kalyx'
seoTitle: 'Kalyx: Stopping the Off-by-One-Day Timezone Bug in React'
date: '2026-06-17'
updatedAt: '2026-12-10'
categories: Library React DatePicker Open-Source
description: 'Rechecking Kalyx, my headless React DatePicker: the real difference is the value model. Dates as UTC strings, tested in every timezone, and what it cost.'
keywords: 'Kalyx, React DatePicker, headless DatePicker, React date picker timezone, ISO 8601 UTC, date off by one day bug, DST bug JavaScript, fast-check property testing, react-day-picker alternative'
locale: en
translationOf: '260617'
sourceHash: c22e3c3015566cb6505c91cd75504bfbe174f94b2c603fc5dc49cc14bd06ec53
---

I built [Kalyx](https://github.com/jiji-hoon96/kalyx), a React date picker library. At first I pitched it as "seven pickers behind one API, smaller than one calendar from a competing library." When I checked again, half of that was wrong and the other half wasn't a differentiator. This post is a rewrite of a retrospective I wrote in June 2026.

What's left is how it handles values. Kalyx always passes a date around as a single UTC timestamp string, and it leaves the job of converting between calendar cells and real moments in time to just two functions. Then it uses tests to check that the conversion is right in every timezone. This post covers why I made those choices and what it cost to keep them.

Kalyx is a headless library. It provides behavior without styles, and the user decides how it looks.

## Why I built it

I had two reasons. I wanted to use hard-to-use date libraries more simply, and I wanted to learn how such libraries are built inside.

The first hard part was turning features on with props. react-datepicker turns on time selection with `showTimeSelect`, month selection with `showMonthYearPicker`, and range selection with `selectsRange`. One component becomes a different thing depending on its prop combination, so the user has to look at prop names and work out which combination they're in. The types get just as complicated: depending on the `selectsRange` value, the shape of what `onChange` receives changes.

I wanted "input, popover, calendar" to be readable just from the JSX structure.

The second was dates shifting by a day. react-datepicker and react-day-picker pass JavaScript's `Date` around, and `Date` is interpreted in the timezone of the computer running the code. Pick April 15 in Seoul and you get `new Date(2026, 3, 15)`; convert it with `toISOString()` to send it to the server and it becomes `2026-04-14T15:00:00.000Z`. You picked April 15, but the server sees the 14th.

react-datepicker's ["Date Selected is One Day Off"](https://github.com/Hacker0x01/react-datepicker/issues/1018) issue was opened in September 2017 and only closed in December 2025.

Ark UI and React Aria avoid this problem by using date objects from a library called `@internationalized/date`. The meaning is precise, but in an app where form state and server responses are all strings, you have to write conversion code every time you pass values back and forth.

Date picking looks small, but it contains calendar math, per-language formatting, timezones and daylight saving time, and keyboard interaction. My goal was to learn these while building, and to make a library where I could explain where a value changes.

## Options that already existed

When I started, I believed there was no library that was headless and also had many kinds of pickers. When I researched again, that premise was wrong. Ark UI and React Aria are already such libraries.

[Ark UI](https://ark-ui.com/docs/components/date-picker) offers single, multiple, and range selection plus month and year selection, through an API where you assemble parts like `DatePicker.Root`. [React Aria](https://react-aria.adobe.com/DatePicker) is Adobe's implementation built around accessibility. So the space for Kalyx is narrower than I first thought.

| Library | headless | Value type | Time input |
| --- | --- | --- | --- |
| react-day-picker | No | `Date` | None |
| react-datepicker | No | `Date` | `showTimeSelect` |
| MUI X | No | adapter object | TimePicker |
| Ark UI | Yes | `@internationalized/date` | Separate `DateInput` |
| React Aria | Yes | `@internationalized/date` | `TimeField` |
| Kalyx | Yes | ISO 8601 UTC string | TimePicker that picks from a list |

Compared with Ark UI and React Aria, there are two differences. Kalyx passes values as UTC timestamp strings that go into JSON as is, and it lets you pick the time from a list. The other two use date objects and have you type the time into hour and minute fields.

Still, "the value is a string, so it's better" is a weak claim. An `@internationalized/date` object also becomes a string with a single `toString()`. What really sets Kalyx apart is the promise that the string always points to a real moment and never gets mixed up with a calendar cell, plus the tests that keep that promise. The next section explains this.

I also measured bundle size again. The roughly 19.5KB on the README badge was the size of the Kalyx file alone, without the other libraries Kalyx pulls in. I had put that number next to sizes of other libraries that included their dependencies. So I remeasured everything by how much the bundle grows when you add one import line to an app.

![Bundle sizes measured the same way: Kalyx DatePicker 18.9KB, react-day-picker 20.0KB, all of Kalyx 25.6KB, Ark UI 42.7KB, react-datepicker 45.4KB, React Aria 75.3KB, MUI X 113.1KB](1.png?w=720)

Measured the same way, Kalyx's DatePicker alone (18.9KB) is about the same as react-day-picker (20.0KB), and all seven kinds (25.6KB) are bigger than that. My original claim that seven pickers were smaller than one calendar from another library was wrong. Size isn't a reason to choose Kalyx.

## Kalyx's value model

Kalyx passes every input and output as a UTC timestamp string. Here's what it looks like for the user. `value` and `onChange` are strings, and `displayTimezone` decides which region's calendar to show.

```tsx
<DatePicker value={iso} onChange={setIso} displayTimezone="America/New_York">
  <DatePicker.Input />
  <DatePicker.Popover>
    <DatePicker.Calendar />
  </DatePicker.Popover>
</DatePicker>
```

### Calendar cells and real moments

Inside Kalyx, two kinds of strings travel around that look the same but mean different things.

One is a calendar cell. The January 15 cell is written as `2026-01-15T00:00:00.000Z`, but it has no timezone. It's just the name of the cell "January 15." In this post I call this a **coordinate**.

The other is the value that goes out through `onChange`: the real moment when that day hits midnight in that region. I call this an **instant**. The same January 15 is `2026-01-15T05:00:00.000Z` in New York and `2026-01-14T15:00:00.000Z` in Seoul.

![The coordinate 2026-01-15T00:00:00.000Z turning into New York and Seoul instants and then back into a coordinate](2.png?w=720)

Only two functions in `@kalyx/core` convert between them: `civilMidnightFromUtcDay`, which turns a coordinate into an instant, and `calendarDayFromInstant`, which turns an instant back into a coordinate. When the user picks a cell and the value goes out, the coordinate becomes an instant; when a stored value decides which month to show, the instant becomes a coordinate. All code that picks a date or decides which month to show goes through one of these two.

Tests keep this promise. For any date and any region, turning a coordinate into an instant and back into a coordinate must give the original value.

```ts
// packages/core/src/__tests__/timezone.property.test.ts:86-94
it('round-trips every UTC calendar coordinate through civil midnight', () => {
  fc.assert(
    fc.property(utcCalendarCoordinate(), zone(), (coordinate, timeZone) => {
      const instant = civilMidnightFromUtcDay(coordinate, timeZone);
      expect(calendarDayFromInstant(instant, timeZone)).toBe(coordinate);
    }),
    RUNS,
  );
});
```

[fast-check](https://fast-check.dev/) is a testing tool that generates random inputs and runs the same check many times. This test generates random dates between 2020 and 2045, pairs them with 14 tricky regions like Kathmandu (+5:45) and Kiritimati (+14), and checks 300 times. The very next test runs the same check for every timezone the runtime knows. On my computer that was 418.

There's a part the library can't fix on its own. If the user passes `"2026-01-15T00:00:00.000Z"`, you can't tell from the string alone whether it's a coordinate or an instant. Mistake the Seoul value `2026-01-14T15:00:00.000Z`, which is already an instant, for a coordinate and convert it again, and you get `2026-01-13T15:00:00.000Z`; every rerender then shifts it by another day.

So I gave up on fixing it automatically and wrote it in the docs as a contract. The user must pass back exactly the value the picker sent out. That's a cost pushed onto the user, and since coordinates and instants are both the same `string` type, the compiler can't stop it either.

### Handling daylight saving time

To turn a coordinate into an instant, you need to know when midnight on that day in that region is in UTC. In regions with daylight saving time, this is tricky. On the day DST starts, the clock skips an hour, so a time that doesn't exist appears; on the day it ends, the same time comes twice.

Kalyx solves this with nothing but `Intl.DateTimeFormat`, which is built into browsers, and no other library. It reads the offset between that region and UTC one day before and one day after the target time. If the two are equal, there's no DST transition in between, so the answer comes right out. If they differ, a transition sits in between, so it checks the two candidates again.

There are two rules. A time that doesn't exist is pushed forward by the skipped amount. A time that comes twice resolves to the earlier one. In New York, asking for 2:30 on March 8, 2026 gives 3:30, and asking for 1:30 on November 1 gives the first of the two 1:30s. These rules match [Temporal's default rules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime), JavaScript's new date API.

### An adapter that passes strings

Kalyx does the timezone math itself and leaves the rest, like adding days or parsing strings, to date libraries like date-fns, dayjs, and luxon. The part connecting the two is called an adapter, and Kalyx's adapters pass every date as an ISO string. Adapters hand timezone-dependent math back to Kalyx, so whichever date library you use, the timezone math comes from the same code.

This approach had a price. In June 2026 I dropped the Temporal adapter. Temporal's strength is splitting "just a date" (`PlainDate`) and "a specific moment" (`Instant`) into different types. But when the adapter passes strings, that distinction can't make it across.

Looking back, the "coordinates and instants are the same `string`" problem from earlier is exactly the problem Temporal solves with types. Choosing strings made it easy to swap date libraries, but it closed off the path to solving that problem with types.

### Seven pickers and three contexts

Kalyx has seven pickers: DatePicker, RangePicker, TimePicker, DateTimePicker, MonthPicker, YearPicker, and WeekPicker. But they weren't built one by one. There are only three React contexts sharing state: date, range, and time.

MonthPicker is DatePicker given a "pick by month" setting, and WeekPicker is RangePicker's calendar made to pick by week. DateTimePicker stacks the date and time contexts.

So fixing one place fixes every picker that uses that part, and a defect in one place spreads to all of them. The reason one DatePicker (18.9KB) isn't far from all seven (25.6KB) is also that most of it is shared.

## The cost of keeping the promise

For three months after 1.0, I spent more time checking this promise than adding features. In that time, three defects showed up that ordinary example tests would have missed.

### Sydney's DST start date

Random testing found the first one. The check "the start of the day in that region must be exactly midnight" broke in Sydney.

Sydney starts DST at 2:00 on October 1, 2034. Midnight that day is still before DST, but the code back then read the offset only once, and happened to read the offset after DST had started. So instead of midnight on October 1, it returned 23:00 the day before. I kept this case as a regression test.

### A test that passed only in Seoul

The second came out of a code cross-review on August 3, 2026. The code that marks the selected cell in the calendar was converting twice. The cell was already a coordinate, and it converted it once more. Picking January 15 did this:

| Region | Stored value | Cell marked as selected |
| --- | --- | --- |
| `Asia/Seoul` (+9) | `2026-01-14T15:00:00.000Z` | 15th (correct) |
| `America/New_York` (-5) | `2026-01-15T05:00:00.000Z` | 16th (wrong) |

In regions whose clocks are ahead of UTC, like Seoul, the two shifts canceled out and it was right by chance, and the existing tests only checked Seoul. The same review found a mistake in the opposite direction too. In Seoul, giving January 1 as the value opened the December calendar.

Both mistakes broke the same rule. A conversion must happen only once, through the function assigned to that direction. After this, I widened core's round-trip test from a few representative regions to every region the runtime knows. The component tests on the React side still use representative regions like `America/New_York`.

### 1:30 in London

The third came out while rewriting this post, when I widened the DST handling check to other regions. In London, 1.4.7 picked the later of the two 1:30s when you asked for 1:30 on October 25, 2026, the day DST ends there. By the rule, it should have been the earlier one.

When I compared the DST transitions of 418 regions from 2020 to 2045 one by one against the Temporal implementation, it picked the later one in 1,908 of the 3,395 transitions where the same time comes twice. In New York, whose clock is behind UTC, it was right by chance. Once again, the tests were concentrated on one side of the world.

In [#226](https://github.com/jiji-hoon96/kalyx/pull/226) I fixed it to read the offset one day before and one day after, shipped it as `@kalyx/core` 1.4.8, and kept the same comparison as a test. The DST handling described earlier is the fixed version.

### 3KB spent on correctness

These fixes cost code. Kalyx has an upper limit on bundle size, and a PR that goes over it fails in CI. When I overhauled timezone handling in August 2026, I raised that limit from 17KB to 20KB in one go. As of September 2026 there were 221B of headroom left, so the next feature can only come in if bytes are cut somewhere else.

Size was the bragging point on the README badge. Even so, a picker that shifts dates by a day in New York is unusable no matter how small it is. **If I have to choose between small and correct, I choose correct.**

## Where I ended up

What I wanted was to use a complicated date library simply. After building it, I found that assemble-the-parts APIs and headless libraries already existed. The remaining difference was further in. Kalyx fixes a value to a single real moment, narrows the conversion between calendar cells and moments down to two functions, and checks that conversion with tests in every timezone.

The biggest thing I learned, as study, was how to say "it's correct." The bundle comparison in the original post was measuring different things, and the test that passed in Seoul was wrong in New York. If you don't write down what you checked and over what range, a number easily turns into a boast.

There are limits too. I'm the only maintainer, it works only on React 19, and `@kalyx/react` had 200 npm downloads from September 5 to 11, 2026. The problem of not separating coordinates and instants by type is held back only by documentation. For accessibility it has keyboard navigation and automated accessibility checks, but I don't yet have grounds to say it's as well verified as React Aria.

So if your app already uses MUI, look at MUI X first; if verified accessibility comes first, React Aria; and if you only need a calendar, react-day-picker. If you've run into dates shifting by a day in forms where values travel as JSON, that's when I'd like you to take a look at Kalyx. If you know a better way, I'd be grateful if you told me in a GitHub Issue.

```bash
pnpm add @kalyx/react
```

On the docs site's [Playground](https://kalyx-docs-site.vercel.app/playground), you can try the seven pickers and change the language and timezone settings yourself.

:::ref

- [docs] [Kalyx official docs site](https://kalyx-docs-site.vercel.app/)

- [docs] [MUI, Date and Time Pickers Timezone](https://mui.com/x/react-date-pickers/timezone/)

- [docs] [Floating UI official docs](https://floating-ui.com/)

:::
