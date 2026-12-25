#!/usr/bin/env bash
# Sourced by the lesson tooling. commit_trailers "<authoring model>" prints the
# trailer lines that end a content commit: the Authoring-Model line the project
# requires, and a Co-Authored-By line when the author is a Claude model, so the
# commits the scripts write carry the same attribution as commits written by
# hand. Another contributor's model gets its Authoring-Model line only: this
# file never guesses an address for it.
commit_trailers() {
  echo "Authoring-Model: $1"
  case "$1" in
    Claude\ *) echo "Co-Authored-By: $1 <noreply@anthropic.com>" ;;
  esac
}
