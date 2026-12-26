// Web chủ đổi màu và phông bằng các biến --kallo-insight-*; phần còn lại cách ly trong shadow DOM.
export const styles = `
:host{display:block;--accent:var(--kallo-insight-accent,#16a34a);--ink:#292524;--muted:#57534e;--line:#e7e5e4;--soft:#f5f5f4;--warn:#b45309;
font:14px/1.55 var(--kallo-insight-font,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif);color:var(--ink)}
:host([hidden]){display:none}
*{box-sizing:border-box}
.box{border:1px solid var(--line);border-radius:16px;background:#fff;overflow:hidden}
section{padding:16px 20px;border-top:1px solid var(--line)}
section:first-child{border-top:0}
h3{margin:0 0 8px;font-size:14px;font-weight:600}
p{margin:0 0 6px}
ul{list-style:none;margin:0;padding:0}
li+li{margin-top:10px}
.muted{color:var(--muted);font-size:13px}
.warn{color:var(--warn);font-size:13px}
.alert{background:#fffbeb}
.row{display:flex;gap:12px;justify-content:space-between;align-items:flex-start;flex-wrap:wrap}
.row>div:first-child{flex:1 1 180px;min-width:0}
.value{font-weight:600;font-size:15px;overflow-wrap:anywhere}
.tag{display:inline-block;padding:1px 9px;border:1px solid var(--line);border-radius:99px;font-size:12px;color:var(--muted);white-space:nowrap}
.tag.review{color:var(--warn);border-color:#fde68a;background:#fffbeb}
button{font:inherit;cursor:pointer;border-radius:99px;border:1px solid var(--line);background:#fff;color:var(--ink);padding:5px 14px}
button:hover{border-color:var(--accent)}
button:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
button:disabled{opacity:.5;cursor:default}
button.primary{background:var(--accent);border-color:var(--accent);color:#fff;font-weight:600}
button.time{padding:0 8px;margin-right:4px;font-size:12px;font-variant-numeric:tabular-nums;color:var(--muted);background:var(--soft)}
input{font:inherit;width:100%;max-width:260px;padding:6px 12px;border:1px solid var(--line);border-radius:12px;color:var(--ink);background:#fff}
form{display:flex;gap:8px;flex-wrap:wrap;margin-top:4px}
audio{width:100%;display:block}
summary{cursor:pointer;font-weight:600}
.talk{max-height:320px;overflow:auto;margin-top:10px}
.talk button{display:block;width:100%;text-align:left;border-radius:12px;padding:8px 12px;margin-top:6px}
.talk button.on{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.actions{display:flex;gap:10px;justify-content:flex-end;align-items:center;flex-wrap:wrap}
`;
