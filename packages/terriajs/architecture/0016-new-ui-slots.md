# 16. Slots for replacing parts of the new UI

Date: 2026-11-06

## Status

Proposed

## Context

Maps built on TerriaJS want their own look and feel while reusing TerriaJS's behaviour. In the current UI, a map changes a part by assigning to a global, mutable registry such as `ExplorerWindowComponents`, which views render through. That registry applies to every map on the page and to every test after the one that set it, takes components of any shape, and each area of the UI needs a registry of its own.

The new UI (`lib/UI`) is built from presentational components, containers that connect them to models and view models, and view models that hold the UI's state and behaviour. A map can build a different layout from those exported parts. Sometimes, though, a map needs to replace one part while keeping everything around it, which composition alone can't do.

## Decision

The new UI has slots: named parts a map can replace whole.

- Each slot is declared, with the props it's given, in the `UISlots` interface in `lib/UI/UserInterface/Slots.tsx`.
- A container renders a slot by name, with its default, instead of rendering the default directly: `<Slot name="SidePanel" defaultComponent={SidePanel} />`. A slot is rendered in one place, so its default is next to it, and the slot's modules import none of the UI.
- An app replaces slots by wrapping the UI, or any part of it, in a `UISlotsProvider`: `<UISlotsProvider slots={{ SidePanel: OwnPanel }}>`. It's the only way to replace a slot, around `UserInterface` or around a layout the app builds from the exported components. A provider replaces slots only inside it, and slots it doesn't name keep what's above it.
- A replacement and a default must take the slot's props; one that doesn't fails the type check.
- Inside a replacement, the slot is its default again, so a replacement that renders the slot wraps the default rather than itself.

Slots are kept few. A part becomes a slot only when a map needs to replace it inside a container it otherwise keeps. A map that wants a larger part to differ builds it from the exported components instead. Adding a slot records which kind of map replaces it and why composing doesn't do.

A slot's name, its props and its default are public API: adding a slot is a minor change, and changing a slot's props or removing a slot is a breaking one.

Variation by data rather than by map stays in registries keyed by type, such as the preview renderers for catalog item types. The current UI keeps `ExplorerWindowComponents` until it's removed.

![New UI Slots idea](./imgs/new_ui_slots.png)

## Consequences

- Replacements are scoped to one UI tree, so two maps on a page, or two tests, don't share them.
- Replacements are type-checked against the slot's props.
- Replacements can depend on configuration read after startup, since they're props rather than assignments to a global.
- Every slot is a contract to maintain, which is why slots are kept few and each needs a reason.
