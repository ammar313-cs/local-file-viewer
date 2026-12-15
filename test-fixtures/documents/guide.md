---
title: Synthetic Viewer Guide
author: Synthetic Fixture Author
date: 2026-12-07
tags: [fixture, markdown, test]
draft: false
---

# Synthetic Viewer Guide

This file is a test fixture for the Markdown renderer. All content is synthetic.

## Table

| Fixture | Folder | Renderer |
| --- | --- | :---: |
| `report.pdf` | documents | PDF |
| `table.csv` | data | Spreadsheet |
| `big.log` | code | Code / text (partial read) |

## Task list

- [x] Show front matter
- [x] Show a table
- [ ] Show maths
- [ ] Show a diagram

## Maths

Inline maths: $e^{i\pi}+1=0$ is Euler's identity.

Block maths:

$$\int_0^1 x^2 dx$$

## Code

```python
def mean(values: list[float]) -> float:
    """Return the arithmetic mean of a non-empty list."""
    if not values:
        raise ValueError("values must not be empty")
    return sum(values) / len(values)


print(mean([1.0, 2.0, 3.0]))
```

## Diagram

```mermaid
flowchart TD
    Open["Open guide.md"] --> Parse["Parse Markdown"]
    Parse --> Math["Render maths"]
    Parse --> Code["Colour code"]
    Parse --> Diagram["Draw Mermaid"]
    Math --> Show(["Show the page"])
    Code --> Show
    Diagram --> Show
```

## Links and images

A relative image from the sibling folder:

![Sample image](../images/sample.png)

A relative link to a file in this folder: [the synthetic report](report.pdf).

> A block quote, with **bold**, *italic* and ~~struck~~ text.
