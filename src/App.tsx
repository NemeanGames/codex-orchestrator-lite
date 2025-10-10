import React, { useState, useMemo } from 'react';

function diffLines(a = '', b = '') {
  const aL = a.split('\n');
  const bL = b.split('\n');
  const max = Math.max(aL.length, bL.length);
  const out = [];
  for (let i = 0; i < max; i++) {
    const left = aL[i] ?? '';
    const right = bL[i] ?? '';
    if (left === right) out.push({ type: 'eq', left, right });
    else if (right && !left) out.push({ type: 'add', left, right });
    else if (left && !right) out.push({ type: 'del', left, right });
    else out.push({ type: 'chg', left, right });
  }
  return out;
}

export default function App() {
  const [message] = useState('Hello from Codex Orchestrator Lite!');
  return (
    <div className="p-4 text-white">
      <h1 className="text-2xl font-bold mb-4">{message}</h1>
      <p>This is a placeholder UI. More features coming soon.</p>
    </div>
  );
}
