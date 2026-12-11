# Comments in a document's text

Since December 2026 the comments themselves run on the comment kit ([comments-kit.md](comments-kit.md)): the Comment
button, the card over the words and the list below are the kit's now. The pills above the field and Check again stay as
written here.

## Behaviour

- A comment sits on the words it is about: the words are marked, and the comment opens right over them, like a popover. The comments column on the window's right edge goes.
- Select words with the mouse or keyboard, while reading or editing, then press Comment to start a new comment. The button stands below the selection, at the right edge of the whole selected text, including in a document window; scrolling, resizing or clearing the selection dismisses it. Selecting already marked words starts a new comment; clicking them without a selection opens their existing comment. Unsaved edits are saved when the comment opens.
- While a document is open, above the field: a pill with the number of open comments, and Check again beside it.
- The count opens all the comments as a list over the field; a click on one takes you to its words.
- Check again hands the comments and edits to the agent, as the Go pill does today, and takes its place. The agent answers in the field in two lines, and what it rewrote is lit green in the document.

## Done when

UI tests: a comment opens over its words, the count and the list, a click in the list scrolls to the words, Check again sends the comments (with the fake agent) and the rewritten words light up. Before and after pictures.
