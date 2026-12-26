// 我が家ダンジョン: キャラのドット絵(16×16)。外部画像なし。
// base は全キャラ共通の色、各キャラの pal が上書き・追加する。'.' は透明。
// JSON の部分(/*JSON*/ 〜 /*END*/)は make_contact_sheet.py も読むので、JSON の書き方を保つこと。
(function (root) {
'use strict';
const DATA = /*JSON*/{
"base": { "k":"#2b1d22", "s":"#ffd9b0", "p":"#ff9191", "m":"#c2545a", "w":"#ffffff" },
"sprites": {

"boy": { "pal": { "h":"#8a5530", "c":"#3f86e0", "b":"#35496e", "r":"#2f6fd0", "y":"#ffd84a" }, "px": [
"................",
"....kkkkkkkk....",
"...krrrrrrrrk...",
"..krrrryyrrrrk..",
"..krrrrrrrrrrk..",
"..khhsssssshhk..",
"..kssksssskssk..",
"..kssksssskssk..",
"..kppssmmssppk..",
"...kssssssssk...",
"....kkkkkkkk....",
"...kcccccccck...",
"..kskccccccksk..",
"...kkbbbbbbkk...",
"....kbbkkbbk....",
"....kkk..kkk...."
]},

"girl": { "pal": { "h":"#7a4326", "c":"#ff7fae", "d":"#e0558a", "r":"#ff4f6d" }, "px": [
"................",
"....kkkkkkkk....",
"...khhhhhhhhk...",
".rrkhhhhhhhhkrr.",
".rrrhhhhhhhhrrr.",
"khhkhsshhsshkhhk",
"khhksksssskskhhk",
"khhksksssskskhhk",
"khkkppsmmsppkkhk",
".k.kssssssssk.k.",
"....kkkkkkkk....",
"....kccwwcck....",
"...ksccccccsk...",
"...kcccccccck...",
"..kddddddddddk..",
"....kkk..kkk...."
]},

"man": { "pal": { "h":"#2f2a33", "c":"#3fa36b", "b":"#56606e" }, "px": [
"................",
".....kkkkkk.....",
"...kkhhhhhhkk...",
"..khhhhhhhhhhk..",
"..khhhhhhhsshk..",
"..khsssssssshk..",
"..kskksssskksk..",
"..kssksssskssk..",
"..kpsssmmssspk..",
"...kssssssssk...",
"....kkkkkkkk....",
"..kcccwccwccck..",
".kskccccccccksk.",
"..kkbbbbbbbbkk..",
"....kbbkkbbk....",
"....kkk..kkk...."
]},

"woman": { "pal": { "h":"#a4562c", "c":"#9a6bd8", "a":"#fff2cf" }, "px": [
"................",
"....kkkkkkkk....",
"...khhhhhhhhk...",
"..khhhhhhhhhhk..",
".khhhhhhhhhhhhk.",
".khhhsssssshhhk.",
".khhsksssskshhk.",
".khhsksssskshhk.",
".khhppsmmspphhk.",
".khhksssssskhhk.",
"khhhhkkkkkkhhhhk",
".kk.kcaaaack.kk.",
"...kscaaaacsk...",
"...kccaaaacck...",
"..kcccccccccck..",
"....kkk..kkk...."
]},

"grandpa": { "pal": { "h":"#e8e8ee", "c":"#7a7f4a", "b":"#5a4a3a", "t":"#b07a3c", "g":"#c9c9d6" }, "px": [
"................",
".....kkkkkk.....",
"...kksssssskk...",
"..ksswsssssssk..",
"..khsssssssshk..",
".khhhhsssshhhhk.",
"..kskksssskksk..",
"..kpsssssssspk..",
"..kwwwwsswwwwk..",
"..kwwwwwwwwwwk..",
"...kwwwwwwwwkkk.",
"...kcgwwwwgcktk.",
"..kscccwwcccstk.",
"...kccccccccktk.",
"....kbbkkbbk.t..",
"....kkk..kkk.t.."
]},

"grandma": { "pal": { "h":"#eceaf2", "d":"#c4c0d0", "c":"#8f4f72", "a":"#f3d9a0", "g":"#e0a92e" }, "px": [
"......kkkk......",
".....khhhhk.....",
"....kkhddhkk....",
"...khhhkkhhhk...",
"..khhhhhhhhhhk..",
"..khhsssssshhk..",
"..kggggssggggk..",
"..kgkkgssgkkgk..",
"..kpggssssggpk..",
"...ksssmmsssk...",
"....kkkkkkkk....",
"....kcaaaack....",
"...kccaaaacck...",
"...ksccccccsk...",
"..kcccccccccck..",
"....kkk..kkk...."
]},

"baby": { "pal": { "h":"#b9783f", "c":"#ffe27a", "a":"#8fd4ff" }, "px": [
"................",
"................",
"................",
"........k.......",
"....kkkhhkkk....",
"..kksssssssskk..",
"..kssssssssssk..",
"..kssksssskssk..",
"..kssksssskssk..",
"..kppssmmssppk..",
"...kssssssssk...",
"....kkkaakkk....",
"...kskaaaaksk...",
"....kccaacck....",
"....kcckkcck....",
".....kk..kk....."
]},

"adult": { "pal": { "h":"#4a3a52", "c":"#f29b38", "d":"#c97420", "b":"#3d4a5c" }, "px": [
"................",
"....kkkkkkkk....",
"...khhhhhhhhk...",
"..khhhhhhhhhhk..",
"..khhhhhhhhhhk..",
"..khhhhssssshk..",
"..khsksssskshk..",
"..kssksssskssk..",
"..kppssmmssppk..",
"...kssssssssk...",
"....kkkkkkkk....",
"...kccddddcck...",
"..kskccddccksk..",
"...kkbbbbbbkk...",
"....kbbkkbbk....",
"....kkk..kkk...."
]},

"child": { "pal": { "h":"#c98236", "c":"#ffffff", "r":"#e8483f", "b":"#3f86e0", "y":"#ffd84a", "d":"#e0a92e" }, "px": [
"................",
"....kkkkkkkk....",
"...kyyyyyyyyk...",
"..kyyyyyyyyyyk..",
".kddddddddddddk.",
"..khhhhsshhhhk..",
"..kssksssskssk..",
"..kssksssskssk..",
"..kppssmmssppk..",
"...kssssssssk...",
"....kkkkkkkk....",
"...krccccccrk...",
"..kskrccccrksk..",
"...kkbbbbbbkk...",
"....ksskkssk....",
"....krrkkrrk...."
]},

"ninja": { "pal": { "n":"#3b4470", "d":"#272d4d", "r":"#e8483f", "g":"#c9d2e0" }, "px": [
"................",
"....kkkkkkkk....",
"...knnnnnnnnk...",
"..knnnnnnnnnnk..",
"..krrrrggrrrrkr.",
"..knnnnnnnnnnkrr",
"..knskssssksnk..",
"..knskssssksnk..",
"..knppssssppnk..",
"..kddddddddddk..",
"...kkddddddkk...",
"...knnrrrrnnk...",
"..ksknnnnnnksk..",
"...kkrrrrrrkk...",
"....knnkknnk....",
"....kkk..kkk...."
]},

"ghost": { "pal": { "o":"#f4f7ff", "d":"#c5d0ee", "h":"#ffffff", "f":"#4fc3ff", "F":"#c8f2ff", "g":"#8c93ad" }, "px": [
"..f.............",
".fFf.kkkkkk.....",
".fFfkoooooook...",
"..f.koooooooook.",
"...koggooooggok.",
"...koookoookook.",
"...koookoookook.",
"..kkopooooooopk.",
"..koohhhhhhhhok.",
".kookohhhhhhokk.",
"..kkoohhhhhhook.",
"...koooohhoooodk",
"...kdooooooooddk",
"....kdoookddddk.",
".....kdk..kddk..",
"......k....kk..."
]},

"mold": { "pal": { "g":"#7ecb4f", "d":"#4f9a37", "l":"#c4f08a" }, "px": [
"................",
".kk.........kk..",
"kllk..kkkk.kggk.",
"kggk.kggggkkdgk.",
".kk.kgllggggkk..",
"...kgllggggggk..",
"..kggggggggdggk.",
"..kgkwgggkwgggk.",
".kggkkgggkkggggk",
".kgppggmmggppggk",
".kggggggggggggdk",
"..kdgggggggggdk.",
"..kddggdggggddk.",
"...kkdddddddkk..",
".kgk.kkkkkkk.kk.",
"..k.........klk."
]},

"mimic": { "pal": { "t":"#b9713a", "d":"#8a4f27", "y":"#ffd34d", "r":"#ff6f8a", "R":"#d9486a", "x":"#4a1f2a" }, "px": [
"................",
"...kkkkkkkkkk...",
"..ktttyttytttk..",
".kttttyttyttttk.",
".kyyyyyyyyyyyyk.",
".kwkxxxxxxxxkwk.",
".kxwkxxxxxxkwxk.",
".kxkkxxxxxxkkxk.",
".kwxwxrrrrxwxwk.",
".kyyyyrrrryyyyk.",
".kttttrRRrttttk.",
".kdtttrrrrtttdk.",
".kddttkrrkttddk.",
".kddddkkkkddddk.",
"..kkkk....kkkk..",
"................"
]},

"golem": { "pal": { "g":"#a9a9a2", "d":"#7b7b76", "l":"#d6d6cc", "v":"#7fb04a" }, "px": [
"................",
".....kkkkkk.....",
"...kkllllggkk...",
"..kllllgggggdk..",
"..kggggggggddk..",
"...kkkkkkkkkk...",
".kkklggggggdkkk.",
"kglkgkwggkwgkgdk",
"kggkgkkggkkgkgdk",
"kggkppgkkgppkgdk",
"kdgkggggggggkddk",
".kkkvgggggggkkk.",
"...kvvggggddk...",
"..kggkkkkkkggk..",
"..kddk....kddk..",
"..kkkk....kkkk.."
]},

"mage": { "pal": { "u":"#6a48b8", "d":"#4a2f8a", "y":"#ffd84a", "h":"#8fe0c0", "c":"#6a48b8", "t":"#a8733c" }, "px": [
".........kk.....",
".......kkuuk....",
"......kuuuk.....",
".....kuuyuuk....",
"....kuuuuuuuk...",
"....kyyyyyyyk...",
".kkkuuuuuuuuukkk",
"kddddddddddddddk",
".kkhsksssskshkkk",
".khhsksssskshhyk",
".khhppsmmspphktk",
"..khksssssskhktk",
"....kccyycckkstk",
"...ksccccccskktk",
"...kccccccccck..",
"..kkkkkkkkkkkk.."
]},

"fairy": { "pal": { "h":"#ffd257", "c":"#6fd68a", "a":"#bdefff", "b":"#8fd0f5", "y":"#fff7a8" }, "px": [
"................",
".....kkkkkk..y..",
"....khhhhhhkyyy.",
"...khhhhhhhhky..",
".kkkhhshhshhkkk.",
"kaakhsksskshkaak",
"kaakhsksskshkaak",
"kabakpsmmspkabak",
"kaaakksssskkaaak",
".kaaakkkkkkaaak.",
"..kkkkcccckkkk..",
".kaaksccccskaak.",
".kabkcccccckbak.",
"..kkkcccccckkk..",
".....kskksk.....",
".....kk..kk....."
]},

"oni": { "pal": { "r":"#f0645a", "h":"#3a2a30", "y":"#ffcc33", "o":"#fff0c2" }, "px": [
"....k......k....",
"...kok....kok...",
"...kook..kook...",
"..khhokhhkohhk..",
".khhhhhhhhhhhhk.",
".khrrrrrrrrrrhk.",
".krrkkrrrrkkrrk.",
".krrwkrrrrkwrrk.",
".krpprrrrrrpprk.",
"..krrkwmmwkrrk..",
"...kkrrrrrrkk...",
"..krrrrrrrrrrk..",
".krkyykyykyykrk.",
".kkkyykyykyykkk.",
"....krrkkrrk....",
"....kkk..kkk...."
]},

"reaper": { "pal": { "u":"#4b3a6b", "d":"#2f2448", "o":"#f6f1e4", "g":"#cfd8e6", "t":"#a8733c", "r":"#e8483f" }, "px": [
"..........kkkk..",
".....kkk.kggggk.",
"...kkuuukkkkkggk",
"..kuuuuuuuk.ktgk",
".kuuukkkkuuk.tkk",
".kuukoooookuktk.",
".kukookookokktk.",
".kukookookokktk.",
".kukpooooopkktk.",
".kuukokokokukok.",
"..kuukkkkkuuooo.",
"..kuuuurruuukok.",
".kuuuuuuuuuukt..",
".kduuuuuuuuudt..",
"kdddkddddkdddkt.",
".kk..kkk..kkk..."
]},

"b3": { "pal": { "u":"#8a4fd0", "d":"#5a2f94", "y":"#ffd84a", "r":"#e8483f", "v":"#b0306a" }, "px": [
".k............k.",
"kyk..........kyk",
"kyyk..kkkk..kyyk",
".kyykkuuuukkyyk.",
"..kkuuuuuuuukk..",
"k..kuuuuuuuuk..k",
"kkkuukkuukkuukkk",
"kvkuuywuuywuukvk",
"kvvkpuuuuuupkvvk",
"kvvvkukwwkukvvvk",
"kvkvkkuuuukkvkvk",
"kk.kkrryyrrkk.kk",
"k..kurrrrrruk..k",
"...kkdrrrrdkk...",
"....kddkkddk....",
"....kkk..kkk...."
]},

"b4": { "pal": { "g":"#57e0c8", "d":"#2ea896", "y":"#ffe45c", "a":"#ff7fd0", "n":"#4a55a8" }, "px": [
"..kk........kk..",
".kaak......kaak.",
"..kk........kk..",
"...kk.kkkk.kk...",
".....kggggk.....",
"...kkggggggkk...",
"..kggggggggggk..",
".kggwkggggwkggk.",
".kggkkggggkkggk.",
".kgppgkmmkgppgk.",
"..kggggkkggggk..",
"...kkddddddkk...",
"..kgknnyynnkgk..",
"..kkknnnnnnkkk..",
"....kddkkddk....",
"...kkkk..kkkk..."
]}

}
}/*END*/;
// 共通色を混ぜた完成版: SPRITES[key] = { pal, px }
const SPRITES = {};
for (const [k, v] of Object.entries(DATA.sprites)) SPRITES[k] = { pal: Object.assign({}, DATA.base, v.pal), px: v.px };
// 現在の絵文字 → スプライトのキー(保存データやランキングは絵文字のままで読み替えられる)
const BY_EMOJI = { '👦':'boy', '👧':'girl', '👨':'man', '👩':'woman', '👴':'grandpa', '👵':'grandma', '👶':'baby', '🧑':'adult', '🧒':'child',
  '🥷':'ninja', '👻':'ghost', '🦠':'mold', '👅':'mimic', '🗿':'golem', '🧙':'mage', '🧚':'fairy', '👹':'oni', '💀':'reaper', '😈':'b3', '👾':'b4' };
// 1ドット=1px の canvas を作る。拡大して描くときは imageSmoothingEnabled = false にする。
function canvasOf(key) {
  const sp = SPRITES[key], cv = document.createElement('canvas'), c = cv.getContext('2d');
  cv.width = cv.height = 16;
  sp.px.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { c.fillStyle = sp.pal[ch]; c.fillRect(x, y, 1, 1); } }));
  return cv;
}
root.DungeonSprites = { SPRITES, BY_EMOJI, canvasOf };
if (typeof module !== 'undefined') module.exports = root.DungeonSprites;
})(typeof window !== 'undefined' ? window : globalThis);
