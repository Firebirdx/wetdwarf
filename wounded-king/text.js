// Turns effect codes such as 'wound:1' into words. Shared by the browser and the text table.
(function (root) {
  const FX = {
    renown: n => `+${n} Renown`, renownAll: n => `everyone gains ${n} Renown`, heal: n => `recover ${n} Vigor`, healAll: n => `everyone recovers ${n} Vigor`,
    wound: n => `lose ${n} Vigor`, woundAll: n => `everyone loses ${n} Vigor`, waste: n => n > 0 ? `the Waste rises by ${n}` : `the Waste falls by ${-n}`,
    item: () => 'an item', itemTo: () => 'an item, for whoever the leader names', loseItem: () => 'somebody loses an item', scatter: () => 'the company is scattered',
    scout: () => 'a new tile is revealed', vision: () => 'a private vision', strike: () => 'a false Question is struck out for all to see', proof: () => 'you learn how many reported visions were lies',
  };
  const fxText = list => {
    const s = list.map(e => { const [k, n] = e.split(':'); return FX[k](+n); }).join(', ').replace('an item, an item', 'two items') || 'nothing';
    return s[0].toUpperCase() + s.slice(1);
  };
  if (typeof module !== 'undefined') module.exports = { fxText }; else root.WK_TEXT = { fxText };
})(typeof self !== 'undefined' ? self : this);
