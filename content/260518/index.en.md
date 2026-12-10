---
emoji: 🧠
title: "State Management"
seoTitle: "Frontend State Management: 7 Kinds of State in React"
date: "2026-05-18"
updatedAt: '2026-12-10'
categories: frontend State-Management React Architecture
description: "Frontend state in seven kinds: local, global, server, form, URL, external, and guards. Where each belongs, what to watch for, and four questions to ask."
keywords: "frontend state management, React state management, TanStack Query, server state vs client state, URL state, form state, State Colocation, single source of truth"
locale: en
translationOf: '260518'
sourceHash: 884ee3e85e44c59a6fdf0fe5ca7c6213f376694073bccb7f65cec281fb029b63
---

This post sorts frontend state into seven kinds and lays out, for each kind, where it should live and what to watch out for. It does not compare which library is better. At the end, it boils everything down to four questions to ask before you create a piece of state.

I picked this topic for a simple reason. Whenever I asked frontend colleagues and colleagues in other roles, "What's the trickiest part of frontend work?", the answer I heard most was "Managing state flow."

These days AI writes code for us, so we spend less time looking at code line by line. That's why I think we need a sharper eye for spotting state that ended up in the wrong place in AI-generated code.

## What state is

State is a value that affects the screen and changes over time.

A post on [hoseung.me](https://blog.hoseung.me/2021-12-05-state-management) describes state as "any data that can affect the UI." Like counts, cart items, whether a modal is open, input values, the logged-in user, the selected tab, whether something is loading: all of these are state.

The React docs call state ["a component's memory"](https://react.dev/learn/state-a-components-memory). It's a mechanism that remembers a value even when the component re-renders, and tells React to re-render when the value changes. If the same component appears ten times on a page, you get ten separate copies of its state.

So a constant that never changes is not state. A design token fixed at build time is not state, but a dark mode the user toggles on and off is.

State doesn't have to live inside a component, either. Values in cookies, localStorage, and the URL are state, and data you fetched from a server and are holding onto is state too.

## Why state is tricky

State is tricky because you can't see at a glance where all those pieces of state are created, who changes them, and when they go away.

Think of a single page in the service you work on. It has dozens to hundreds of components. Some components own their own state, some share state with siblings, and some receive it from a parent. Some state has to survive a refresh, and some has to disappear when the tab closes.

That creates invisible chains. Clicking A refetches B's data, which closes C, and closing C wipes out the form you were filling in. If this chain isn't written down anywhere in the code, you have to redraw it in your head when you fix a bug.

I think the first step toward untangling these chains is knowing that state comes in different kinds.

## Seven kinds of state

The first split is between server state and client state.

[Kent C. Dodds](https://kentcdodds.com/blog/application-state-management-with-react) splits state into what you hold so you can use server data quickly (Server Cache) and what exists only on screen to make the UI work (UI State). The [TanStack Query docs](https://tanstack.com/query/latest/docs/framework/react/guides/does-this-replace-client-state) likewise describe it as a server state library, and Redux, MobX, and Zustand as client state libraries.

The two behave differently.

Server state arrives asynchronously, can be changed by other users, and goes stale over time. Client state changes immediately, is under our control, and goes back to its initial value on refresh.

If you handle both with the same tool, you end up writing all the code yourself for things like when to throw the cache away and when to refetch in the background.

I split it further, into seven kinds. These seven don't follow a single criterion, so one piece of state can fall into two kinds. Think of them less as a perfect classification and more as questions to ask when deciding how to handle a piece of state.

- **Local State**: state used only inside one component or a narrow tree
- **Global State**: state the whole app shares
- **Server State**: state whose original lives on the server while the client holds a copy
- **Form State**: state that exists only while the user is typing
- **URL State**: state that lives in the address bar, so it can be shared and survives a refresh
- **External State**: state outside React, such as cookies, localStorage, sessionStorage, and IndexedDB
- **State Guard**: not state itself, but logic that looks at state to block or allow access

There are also complex flows that call for a state machine, and real-time collaboration state, but this post doesn't cover them.

## Local state

Local state is used only inside one component, and the outside has no need or right to know about it. Things like whether a modal is open, whether a toggle is on, or the search term being typed.

```tsx
function SearchBox() {
  const [query, setQuery] = useState("");
  return <input value={query} onChange={(e) => setQuery(e.target.value)} />;
}
```

The hard part of local state is deciding which component it belongs in.

If two sibling components need to see the same value, you lift the state up to their common parent and pass it down as props. Everyone does this much naturally.

But when the code later changes and only one child uses that state, people rarely move the state back down into that child. This is the problem [Kent C. Dodds's State Colocation](https://kentcdodds.com/blog/state-colocation-will-make-your-react-app-faster) post points out.

Then the parent piles up state that has nothing to do with it, and every time that state changes, every child under the parent re-renders.

**So keep state as close as possible to the code that uses it.** If only one child uses a piece of state, move it into that child. The parent gets lighter by that much.

## Global state

Global state is state that has to be readable from anywhere in the app. Login info, theme, language, and notifications are candidates.

Creating a piece of global state is like promising that anywhere in the app can read this value by this name. The code doesn't show which components depend on the value, so the app gains one more invisible connection. That's why, before creating global state, I question once more whether the whole app really needs it.

## Server state

What makes server state tricky is the nature of the data.

If you put API data in `useState` and manage loading and errors yourself with booleans, you end up writing the same code over and over on every screen. Tanner Linsley, who created TanStack, says client state is synchronous and predictable. Server state, on the other hand, arrives asynchronously and is shared by many components, so caching, refetching, and errors have to be handled carefully. That's why you don't handle the two with the same tool.

Server data held by the client is a snapshot taken at some moment. Over time it drifts from the actual value on the server. Requests can also fail, so separate states like waiting, failed, and succeeded get attached.

Above all, there's no guarantee that responses come back in the order the requests went out. Type "react" quickly into a search box and requests for r, re, rea, reac, and react go out in turn. But if the response for "react" arrives first and the response for "rea" arrives later, the screen ends up showing the results for "rea". To prevent this, you have to write code every time that cancels the previous request or numbers each request.

## Form state

Form state changes very often while the user types, and usually disappears after submission. It isn't shared with anything else, and most of the time there's nowhere to save it.

The problem is that it changes often. If you re-render on every keystroke, input visibly slows down in a large form. On top of that, a form holds more than values. Validation, whether something was edited, whether it's submitting, error messages, and how many steps the user has completed all live together in one form.

With a checkout form split into several steps, users expect the steps they've completed to still be there even if they refresh midway. If you keep it only in `useState`, a refresh wipes it all. So values that only need to last within the tab go in sessionStorage, and steps that need to be shared go in the URL. Form state is used together with external state or URL state like this, depending on how long it needs to last.

## URL state

Picture choosing a category, a sort order, and a page number on a search page. If you keep these values in `useState`, three problems appear.

- Refreshing resets the filters
- If you send the URL to a friend, they see the page without filters
- Pressing back doesn't return you to the previous filters

**Put these values in the URL.** The URL handles refresh, sharing, and the back button without any extra code.

```
/products?category=shoes&sort=price-desc&page=2
```

This one line of address contains "page 2 of the shoes category, sorted by price from high to low."

That said, the URL is visible to everyone. Don't put values that others must not see, like passwords or auth tokens, in it.

If you put a search term straight into the URL as it changes on every keystroke, the history piles up one entry per character. In that case, apply it after typing stops, or instead of `push`, which adds a new history entry, use `replace`, which replaces the current one.

URL values are always strings. Putting in numbers or arrays needs code that converts them to strings and back, and characters like Korean text or `&` have to be [rewritten according to set rules](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams). Writing this by hand every time makes bugs easy to introduce.

```tsx
const params = new URLSearchParams(location.search);
const page = Number(params.get("page") ?? "1");
params.set("page", String(page + 1));
navigate(`?${params.toString()}`);

const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
```

The four lines at the top are handwritten, and the last line uses [nuqs](https://nuqs.dev/). In nuqs, parsers like `parseAsInteger` take care of string conversion and types. It works in most environments, including Next.js, React Router, TanStack Router, and Remix.

URLs also have length limits. Servers, browsers, and the services that build share previews each accept different lengths, and some cut URLs off shorter than you'd expect. So keep only the key filters that need sharing in the URL, and leave the rest to sessionStorage or the server.

## External state

External state is state outside React, such as cookies, localStorage, sessionStorage, and IndexedDB. These values stay put even when React removes and re-renders a component.

Which storage to use depends on how long the value needs to last, how big it is, whether it has to be readable immediately, and whether it needs security.

- **Auth tokens**: [OWASP](https://owasp.org/www-community/HttpOnly) recommends HttpOnly, Secure cookies first, which JavaScript cannot read. localStorage is readable from JavaScript, so if a malicious script gets in, it takes the token as is
- **Values that need to last and aren't sensitive**: put them in localStorage
- **Values that can disappear when the tab closes**: put them in sessionStorage
- **Offline cache, large data, files**: put them in IndexedDB

Cookies, localStorage, and sessionStorage store only strings. To store an object you have to convert it with `JSON.stringify` and convert it back with `JSON.parse`, and values get changed or lost along the way.

```ts
JSON.stringify({ when: new Date() });
// → { "when": "2026-05-19T..." } — Date becomes a string

JSON.stringify({ map: new Map([["a", 1]]) });
// → { "map": {} } — Map is lost entirely

JSON.stringify({ value: undefined });
// → "{}" — the undefined field is omitted
```

`Date` becomes a string, and `Map`, `Set`, and `undefined` disappear. `BigInt` throws an error outright. So when you put objects into external storage, you need to know which values break, and add a conversion layer if needed.

The bigger problem is that React doesn't know when external state changes. Writing a value to localStorage doesn't re-render the component. There are usually three ways to solve this.

- **Custom hook**: wrap it in a hook like `useLocalStorage` to keep it in sync with React state. It's lightweight, but you have to handle cases like multiple tabs or server rendering yourself
- **`useSyncExternalStore`**: a hook added in React 18 that prevents part of the screen from showing an old value when reading values from outside React
- **Library features**: state libraries provide storage integration out of the box, like Zustand's `persist` and Jotai's `atomWithStorage`

**Once you bring external state into React, keeping the two in sync becomes our responsibility.** Another tab can change the value, the server can change a cookie, or the user can edit localStorage directly in DevTools. Big bugs often come from cases like these.

## State guards

A state guard is logic that looks at state to block or allow navigation or actions. The most common example is an auth guard that blocks users who aren't logged in.

```tsx
function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <Spinner />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}
```

There are also permission guards that only let in certain roles, flow guards that split entry paths, and validation guards that open the next step only after the previous one is done.

Guards tend to pile up in one place. A single component ends up containing "if not logged in, go to the login page; if no permission, go to 403; if the cart is empty, go to the product page; if the user is suspended, go to a notice page." Once it grows like this, it's hard to find which condition blocked you.

**So each guard checks only one thing, and multiple guards are combined by wrapping.** Write it like this.

```tsx
<AuthGuard>
  <RoleGuard role="admin">
    <FlowGuard require={["cartHasItems"]}>
      <CheckoutPage />
    </FlowGuard>
  </RoleGuard>
</AuthGuard>
```

This way, adding a new guard doesn't require changing the existing ones.

When writing a guard, think harder about where to send the user after blocking than about the blocking itself. If you only block and there's nowhere to send them, the user sees a blank screen or a loading state that never ends.

The most common bug is the protected screen briefly showing before the check finishes. Checking login usually requires asking the server, which takes time, and meanwhile `isAuthenticated` is briefly `false`. If you don't handle the loading case separately, the protected screen shows in that gap, or a logged-in user gets wrongly sent to the login page.

```tsx
// Ignores loading and handles only missing data => incorrect
if (!user) return <Navigate to="/login" />;

// Treat loading as a first-class state (early return) => correct
if (isLoading) return <Spinner />;
if (!user) return <Navigate to="/login" replace />;
return children;
```

Permission guards commonly use one of two approaches.

- **RBAC**: grants permissions per role. It's simple, but the more finely you split roles, the more the number of roles grows
- **ABAC**: decides permissions by combining attributes, like "if the user is the author, on the same team, or an admin." It's flexible to express but hard to build and change

I recommend checking permissions in the router before entering a screen, as in [TanStack Router's RBAC guide](https://tanstack.com/router/v1/docs/framework/react/how-to/setup-rbac). If you keep permission checks as data, a list of roles and permissions, instead of scattering them throughout the code, a policy change only means editing the data.

## Wrapping up

State management is hard because we often forget that state comes in kinds, and that each kind needs different tools and different thinking.

Keep local state close to where it's used, and question once more whether global state really needs to be global. Treat server state as a copy of server data, and put forms wherever matches how long they need to last. Put values that need sharing in the URL, and remember that keeping external storage in sync is our responsibility. Split guards into small pieces and combine them.

Boiled down to four questions, it looks like this.

- Where does the original of this data live?
- Can this value be computed, or does it really need to be stored?
- Among the combinations of these states, are there any that should be impossible?
- Does this state really belong here?

It's easy to tell AI, "Add one more `useState` here." But only the person reading the code knows what that one line adds to the app's invisible chains. The next time you're about to write a `useState`, I hope you pause once and ask, "What kind of state is this?"

:::ref
- [docs] [React, Choosing the State Structure](https://react.dev/learn/choosing-the-state-structure)
- [docs] [React, You Probably Don't Need Derived State](https://legacy.reactjs.org/blog/2018/06/07/you-probably-dont-need-derived-state.html)
- [docs] [XState](https://xstate.js.org/)
:::
