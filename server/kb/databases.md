# Databases

## Indexes

A database index is a data structure that helps the database find rows faster. Indexes speed up reads for common filters and joins, but they add storage cost and make writes slightly slower.

## Transactions

A transaction groups multiple database changes into one unit of work. If one step fails, the database can roll back the whole transaction so the data does not end up half-updated.
