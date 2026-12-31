---
'@human-kit/ui': patch
---

pr: #297

`Composer`: `setLink` adds `https://` to a host with any ending, such as `clinica.ar` or `clínica.com.ar`, and `mailto:` to an email address. Before, these became relative links that opened the wrong page. A file name such as `readme.md` and a relative path stay as they are. A paste and the links in HTML or Markdown do not change.
