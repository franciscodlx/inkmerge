-- Deleting a team or a list looks its merges up by both columns.
create index merges_round_team_idx on public.merges (round_id, team_id);
