/** Clipboard HTML of the programs that people paste from, and HTML that attacks the page. */
export const PASTES: Record<string, string> = {
	paragraphs: '<p>one</p><p>two</p>',
	'inline only': 'some <b>bold</b> and <i>italic</i> text',
	'word processor (web)':
		'<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><p dir="ltr" style="line-height:1.38;"><span style="font-size:11pt;font-weight:700;">Title</span><span style="font-weight:400;"> body</span></p><br><ul style="margin:0"><li dir="ltr" aria-level="1"><p dir="ltr" role="presentation"><span style="font-style:italic">Item</span></p></li><li><p><span style="text-decoration:line-through">Gone</span></p></li></ul></b>',
	'word processor (desktop)':
		'<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta name=Generator content="Microsoft Word 15"><style><!-- p.MsoNormal {margin:0cm;} --></style></head><body lang=ES><!--StartFragment--><p class=MsoNormal><b><span lang=ES>Bold</span></b><span lang=ES> text&nbsp; here<o:p></o:p></span></p><p class=MsoListParagraph style="text-indent:-18.0pt"><![if !supportLists]><span>·<span style="font:7.0pt">&nbsp;&nbsp; </span></span><![endif]>First<o:p></o:p></p><!--EndFragment--></body></html>',
	spreadsheet:
		'<table><colgroup><col width=80></colgroup><tr><td class=xl65>A1</td><td>B1</td></tr><tr><td>A2</td><td><b>B2</b></td></tr></table>',
	'table row only': '<tr><td>x</td><td>y</td></tr>',
	'web page':
		'<h1>Head</h1><div>Some <a href="https://example.com/a?b=1&c=2" onclick="x()">link</a><br>next line</div><pre><code class="language-ts">const a = 1;\n  b();</code></pre><blockquote><p>Quote</p></blockquote><hr><p>After</p>',
	'nested lists':
		'<ul><li>a<ul><li>b</li><li>c<ol start="4"><li>d</li></ol></li></ul></li><li>e</li></ul>',
	'broken lists': '<ul><ul><li>deep</li></ul><li>one</li>text</ul><li>alone</li>',
	'span with spaces':
		'<span>a</span><span class="Apple-converted-space">&nbsp;</span><span>b</span><span>&nbsp;</span>c   d',
	'break at the end': 'line<br><br class="Apple-interchange-newline">',
	image: '<p>pic <img src="https://example.com/x.png" alt="x" title="t"> end</p>',
	'image with data': '<img src="data:image/png;base64,AAAA"><img src="blob:https://a/b">z',
	chip: 'Hi <span data-mention-token data-trigger="@" data-id="7" data-label="Ann" data-mention-data="{&quot;a&quot;:1}">@Ann</span>!',
	script:
		'<script>window.__pwned = 1</script><p onclick="window.__pwned=1">x</p><img src=x onerror="window.__pwned=1"><svg onload="window.__pwned=1"><a href="javascript:1">s</a></svg>',
	'script links':
		'<a href="javascript:alert(1)">a</a><a href=" java\tscript:alert(1)">b</a><a href="data:text/html,x">c</a><a href="vbscript:x">d</a><iframe src="https://x"></iframe><object data="x"></object><style>*{}</style><math><mi>x</mi></math>',
	'noscript trick':
		'<noscript><p title="</noscript><img src=x onerror=window.__pwned=1>">t</p></noscript>',
	'template content': '<template><p>hidden</p></template><p>shown</p>',
	'rtl text': '<p dir="rtl">שלום <b>עולם</b> abc</p>',
	emoji: '<p>👩‍👩‍👧‍👦<b>👍🏽</b>é</p>',
	'css bold':
		'<span style="font-weight: 800">a</span><span style="font-weight:bolder">b</span><span style="text-decoration: underline line-through">c</span><span style="font-style:italic;font-weight:normal">d</span>',
	'style reset':
		'<b>a<span style="font-weight:400">b</span>c</b><i>d<span style="font-style:normal">e</span></i>',
	'code spans': '<p>use <code>a <b>b</b></code> now</p>',
	'white space': '<p>  a \n  b\t\tc  </p>\n\n  <p> d</p>',
	'div soup': '<div><div>a</div><div><span>b</span><div>c</div></div>d</div>',
	empty: '',
	comment: '<!-- x -->',
	'deep nesting': '<div>'.repeat(60) + 'deep' + '</div>'.repeat(60)
};

export const PLAIN = [
	'one line',
	'two\nlines',
	'windows\r\nlines\r\n\r\nmore',
	'  spaces  and\ttab ',
	'Hi @[Ana](user:42) there',
	'https://example.com/a_b',
	'👍🏽 é עברית'
];
