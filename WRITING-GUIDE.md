# How to publish a blog post

Everything happens on github.com — nothing to install.

## Publish a post
1. Open the repo `anshulangira/anshulangira.github.io`.
2. Click **Add file → Create new file**.
3. In the name box type: `_posts/2026-12-15-my-post-title.md`
   (date first, then a short title with hyphens; the `_posts/` part creates the folder).
4. Paste the template from `_drafts/example-post.md`, edit, and write your post below the `---` lines.
5. Click **Commit changes**. After ~1 minute it appears at
   `https://anshulangira.github.io/blog/` (check the **Actions** tab for a green tick).

## Images and charts
- **Add file → Upload files**, upload into `assets/img/posts/`
  (type the folder path in the upload screen, or create it once by uploading there).
- Use in a post: `![What the chart shows](/assets/img/posts/chart-name.png)`

## Drafts
Files in `_drafts/` are never published. Keep work-in-progress there and move it
into `_posts/` (rename with a date) when ready.

## Edit or remove a post
Open the file under `_posts/`, click the pencil icon to edit, or the `...` menu → Delete file.

## Markdown cheat-sheet
`## Heading` · `**bold**` · `*italic*` · `[text](url)` · `- bullet` · `1. numbered` · `> quote`
Equations: add `math: true` to the front matter and write `$x^2$` or `$$ ... $$`.
