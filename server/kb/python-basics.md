# Python Basics

## List Comprehensions

A list comprehension is a concise Python expression for building a new list from an iterable. It combines a loop, an optional filter, and the output expression in one readable line.

Use a list comprehension when the transformation is simple:

`squares = [number * number for number in numbers]`

For complex branching or side effects, a normal `for` loop is usually easier to read and maintain.

## Functions

Functions group reusable behavior behind a meaningful name. Good functions usually do one job, accept explicit inputs, and return a value instead of changing global state.
