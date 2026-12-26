# Election Vote Anomaly Audit

## Purpose

The candidate-level source data contains negative vote values. These are outside
the ordinary domain of candidate vote counts and must be reviewed before they
are used in derived metrics or presented as ordinary counts.

The TCPD Lok Dhaba codebook defines `Votes` as the number of votes received by
a candidate, but does not document a negative sentinel convention. Therefore,
SattaGraph does **not** assume that `-1` means missing data.

## Current Maharashtra data profile

The checked-in election database currently contains:

- **2 candidate records** with negative vote values (both recorded as `-1`).
- **0 result summaries** where both winner and runner-up vote counts are
  present and the recorded winner vote count is lower than the runner-up vote
  count.
- **7 candidate records** with exactly zero votes.

The two candidate-level negative values occur in records whose result summaries
do not provide runner-up vote counts. They are therefore flagged as negative
candidate values, not misreported as winner-below-runner-up contradictions.
Zero-vote records are counted separately and are not automatically treated as
missing or invalid.

## Policy

1. Preserve the source value exactly; do not silently change `-1` to `0` or
   `NULL`.
2. Flag negative candidate vote values for review.
3. Flag result summaries where both vote counts are present and winner votes
   are below runner-up votes.
4. Keep zero distinct from negative and null values.
5. Do not infer an unopposed contest from zero or negative vote values.
6. Carry source name, URL, retrieval date, and verification status into each
   diagnostic so a researcher can trace the record.

## Running the audit

The read-only audit function is `pipeline.election_qa.build_election_vote_qa`.
It accepts an existing SQLite connection and returns structured diagnostics.
The function tolerates legacy database exports that predate the
`contest_status` column; in those databases it cannot exclude explicitly
classified unopposed contests from the winner-order check.

The regression tests in `tests/test_election_qa.py` check the current known
anomalies and ensure the distinction between negative, zero, and null values
is not lost.

This audit does not alter the database, CSV exports, election results, or
frontend presentation. Any future correction requires source-level
verification against the relevant Election Commission statistical report.

## Source review of the two negative candidate values

The two `-1` candidate records have now been matched to individually
documented unopposed by-elections:

| Year | Constituency | Candidate | Evidence |
|---|---|---|---|
| 1964 | Ambegaon | Smt. V. A. Awate | The ECI-derived result record lists one candidate and no vote total; the candidate's ECI result history records the win. The result is also described as unopposed in the constituency history. |
| 1968 | Melghat | R. Mhatang | The ECI-derived result record lists one candidate and no vote total; the election record identifies one candidate for the seat and no poll totals. |

Sources:
- [Ambegaon 1964 by-election record](https://www.politicianrecord.com/election/bye-la-maharashtra-ambegaon-1964/)
- [V. A. Awate's ECI result history](https://www.politicianrecord.com/leaders/v-a-awate-maharashtra-580269/)
- [Melghat 1968 by-election record](https://www.politicianrecord.com/election/bye-la-maharashtra-melghat-1968/)
- [Melghat 1968 result listing](https://www.electionsofindia.org/by-elections/vidhan-sabha/1968/maharashtra/melghat/)

These classifications are based on the one-candidate result records and their
published election histories—not on the `-1` values themselves. The pipeline
now marks these two contests as `Unopposed` with source URLs and suppresses
vote totals and derived vote metrics for them when the election pipeline is
rebuilt. The original candidate-level `-1` values remain unchanged in source
data; this change does not rewrite them to zero or null.
