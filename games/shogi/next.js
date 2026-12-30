// 「次の一手」の問題。自動対局に出てきた局面から、いい手がほとんど1つだけの所を選び、長く読み直して確かめたもの。next.html とテスト(node)で使う。
(function (root) {
'use strict';
const KINDS = ['やさしい', 'ふつう', 'むずかしい'];
// [番号, むずかしさ, 平手の始めからその局面までの手, おすすめの手と、そのあとの読み, ヒント, 説明]
// 手は engine.js の数を36進数の3文字にしたもの。番号は「解けた」の保存に使うので、変えない。足す時は最後に足し、badge.js の NEXT と daily も見る
const LIST = [
  ['n01', 0, '4oo2s356l3oc5kw3a06dm1hh6h7i6o5kw1dy4472xj6ry36f3ah2dr49t3dl3sf49u', '2w62vo1nb1oodg0', '相手の駒で、すぐに取れるものがあります',
    '７四の角を、歩で取れます。歩１枚で角が手に入る、大きな得です。相手が指した手に気を取られず、まず「取れる駒はないか」を見ましょう。'],
  ['n02', 0, '4oo3a056l36f6ry1e24vu16s6ks13g6gy0zv3zl42o6kh13e6od16z4hi0ek5s44695e116q3sf2a64ac1dy3e33dl3eu2j649u3684vu32u33cizk6dm3877dj3dl3e30lh6gy3h62j61hieu726m4352e8e8p42f1hs', '3dk0pb6z64b62ea', 'ねらわれている角の、動ける先を見ましょう',
    '３三の角は、と金に取られそうです。逃げる先の２四には相手の飛車がいるので、逃げながら飛車を取れます。'],
  ['n03', 0, '4oo3a03sf2s36h23oc6rw16q4ox1dw4s91hq7kb1e73w06c06dm4474wnip53ap1hh6vh33x5l50i65a61ab66n2z94v50ek2w62vo2wf3vi3w121e4nx36n2xe231en11z54vb2xe7cw3z46kq4sy5oy5o05oi3wy4zf4yw3w83v83w13024vb3z24s93103zk', '4ny30y17947o6e0', '桂馬が２つの駒に当たっています。どちらが得でしょう',
    '桂馬が飛車と角の両方に当たっています。取るなら飛車です。５六の角を取ると、７六の飛車に桂馬を取り返されます。'],
  ['n04', 0, '4oo2s356l3oc5kw3a06dm1hh6h7i6o5kw1dy4472xj6ry36f3ah2dr4v52z96kh16q2wh2vo1nb1oodg01jr1oo4kl4l31z51n73o43ou3nu4lu3z9dcg6du6d44nj4b82ag2hd3h62fo1zgd5k16s3h533jf8r6366va2dq5l539z1lm1lk1l34pg6gyizz6dd4nz6gw6z96l0khy4oyjlp4t333c6yt6z32c57a06ocjt5fpz32u1js1ckfwv7h16kjj4b6gy6dy6kh7ns28l26k2ht2c53w83vi6cw', '6rx6om7kl5ky6o4', '龍で取れる駒があります',
    '４八の銀をただで取れて、しかも王手です。相手は王手を受けないといけないので、続けて攻められます。'],
  ['n05', 0, '4oo3a04s92s36km16q6rw1dw6v81hq6yt3oc4zf1e73w06c06de5p36onjax6od4696gw1hh6rn0ek6v85p356l6gp6h61ac6kr7o84ev2dr6ry3h62ek2dj7km7dj6o27kd7k4j0q6ag4sg5l54og5p35nz5oh40n6kj4yw6rw2vo6gv4kl4l34ju5vo6dy4zf6gw6gp4z240nkaaco863962u', '7v16za4es5a5767', '龍で、王手をしながら駒を取りましょう',
    '桂馬を取りながらの王手です。相手が受けたあとも、９九と１九の香車をねらえます。王手と駒取りがいっしょの手は、強い手です。'],
  ['n06', 0, '4oo3a04s92s36km16q6rw1dw6v81hq6yt32u5l54696ry0ek6ob1dw3w01ab7ra3h64l33z34hi36f56l0ed7k413e3ou0zv2sl2ru3pu2vw4si2dj6rw5hu', '5ds2oi6h63kr5hd', '角が歩に取られそうです',
    '８七に歩を打たれて、角が取られそうです。８八の角が動ける所は９七だけなので、そこへ逃げます。'],
  ['n07', 0, '4oo2s356l3oc5kw3a06dm1hh6h7i6o5kw1dy6ry2dj4zf1vu5303h64hi2oi6od1ab6ks1s04vu0hw0yf2mv5s4103', 'gi116q3s71vu5e1', '角が飛車に取られそうです。逃げる時に、もう１つ得をしましょう',
    '９二の角が、飛車に取られそうです。相手の陣地から出る時も成れるので、６五角成で、逃げながら馬を作れます。'],
  ['n08', 0, '4oo3a04s92s36kq3oc5kw16q5oi1ab6h732u3sf2ds3lk1eg4op3dl5a62oi6jo1s06ry46966n07g5l52dq5oh4kl4l34ju', '5hu1wu3p41dyeg5', '飛車の成りこみを止めましょう',
    '８筋の飛車が、８九へ成りこもうとしています。８七に歩を打つと、成りこみを止めながら、飛車取りにもなります。'],
  ['n09', 0, '4oo3a056l36f6ry1e24vu16s6ks13g6gy0zv7kd13e6ks0zm3zl1ad5s41714sa42o5l54696a02vo5a61z56o62s366n07f33c3684hi2dj3zk32u', '36w3663p440len9', '取られそうな銀で、何か取れませんか',
    '５五の銀が歩に取られそうですが、その銀で４四の角を取れます。飛車で取り返されても、銀と角の交換なので得です。'],
  ['n10', 0, '4vu2s34oo3oc5kw16q6o61dw3zl1hq6kq1ab6ry0ek56l3dl4zf1e74hi1hh33c2rueu726l3sf36f3lk2zg4032oi', '5k434i46g0i6530', '角が歩に取られそうです。どこまで下がるとよいでしょう',
    '９五の角が、歩に取られそうです。８六へ下がると、８五の歩にまた取られます。７七まで下がれば安全です。'],
  ['n11', 0, '4oo3a04s92s36kq3oc5kw16q5oi1ab6h732u6ry2dj6kh42g4zf4kl4l3ieh5s25hu5vo4697dg1dw5hm36f3w00ek6oc1hh6va2oi6yt0i65a61vu72o2s34dx1dy3sf3kr6rx2vo66n1s056l3rx4sa6du3sg1wc2w61036d4', '4ju6gp4oe7gj2wf', '飛車の前に、取れる歩があります',
    '８六の歩を取りながら、次は８七の桂馬もねらっています。駒を取る手が、次のねらいにもなると、相手はいそがしくなります。'],
  ['n12', 0, '4oo3a04s92s36km16q6rw1dw6v81hq6yt32u6va0ek3w03yo7kb3dl6rw2dj4vuizs6de5p32zr2z928n3vifmehix3324s130y6cw6dm6l45kwk3m4wn1ai3vj40i28i26l7kd7kb3ap4vc34i1aueqm0zx4v518yeu72302ae1lb34i6oi2dz2ds4rr382eu72z91ci3x24441i03w13vi3w01lb2fq1owd1p1hh1i01hi1xx1vu1wn0eb09k0hwcqq0yd0wj0w02fo42od5k0i70w11jm6hh4wn03t5046ytj3l', '4zf0cy0ap79o0hv', '相手の攻めの中心になっている駒は、どれでしょう',
    '４六の桂馬は、次に３八へ飛びこめる、相手の攻めの中心です。歩で取れます。歩は取り返されますが、歩と桂馬の交換なので得です。'],
  ['n13', 1, '4oo3a04s92s36km16q6rw1dw6v81hq6yt3oc3w0iz46dm1e76va0em6ob1dy4si2dj5l56hj4wnhj54vk4476rn4vd4vu6l47djibm1nb4kl4l34ju5hu', '4oedg06gp5773dl', '飛車を逃がしながら、得をしましょう',
    '８六の飛車が、歩に取られそうです。７六の歩を取りながら逃げると、６七の龍といっしょに、７七の桂馬もねらえます。'],
  ['n14', 1, '4oo3a056l36f6ry1e24vu16s6ks13g6gy0zv3zl42o5s44696od16q4ac2z93e33dl3eu1hh49u13746j6z62j63684a2', 'khy7u307e4vu2dj', '歩が成れる所を見ましょう',
    '桂馬を取りながら、歩がと金になります。飛車で取り返されても、歩と桂馬の交換なので得です。'],
  ['n15', 1, '4oo3a04s92s36kq3oc5kw16q5oi1ab6h732u6ry1dy4zf0w04hi2z96kh46972e2dj6a013e5e10zv6nt2oi4vu0ls75k3h67gi1oo6dk2kx3sf2ru5kw36f75k3dl5a649k56l4kl4l34kc6du5hu4ac', 'j076dkizy11u1s1', '８筋の歩と飛車を、うまく使いましょう',
    '歩を取りながら、と金ができて、９九の角取りです。同角なら、同飛成で角を取って龍ができます。'],
  ['n16', 1, '4oo3a056l36f6ry1e24vu16s6ks13g6gy0zv3sf42o3zl1am6od32u33c6c06dm1dx3872dj', 'eu70el1ee1dy1jq', '歩が成ると、いくつの駒に当たるでしょう',
    'と金が、飛車と金の両方に当たります。４四の角が後ろで支えているので、と金を取られても、角で取り返せます。'],
  ['n17', 1, '4oo3a04s92s36km16q6rw1dw6v81hq6yt32u3w026k6vh36e4zf4695a61ab6ob2e84361e56rn1ai66n3dl4dx3h64sg4df36x59oexs2a672qit166f0zx5022kn5a63oc4dx4kl3ho49m56l2xg3sg1eg4acjrkf8j57763862c62t79k2tv7d510c6kqcqy0w01945w26v81coeq4i3y', '3840pbdy81hh3e3', '持ち駒の桂馬で、２つの駒を同時にねらえます',
    '３二の玉への王手と、５二の飛車取りがいっしょになる「王手飛車」です。４三の金で桂馬を取ってきたら、２三龍で詰みです。'],
  ['n18', 1, '4oo3a04s92s36km16q6rw1dw6v81hq6yt32u3w03z34si46953052i52o1e746r26k4a21hi4003yo3zf3874vu34i42wjs06h638346hihs42y5rv4yx37s3tj4vu4vm2vo6qu2dj5z80wa53m42o4s11ab11v', '49kcqyiln5zj3zd', '取られそうな駒を守るより、大きなねらいがあります',
    '桂馬をはねて、３七の角をねらいます。先に８一の桂馬を取られても、角と交換できれば得です。守るより、もっと大きい駒をねらう手があります。'],
  ['n19', 1, '4oo3a04s92s36km16q6rw1dw6v81hq6yt32u3w03z34si46953036846r1ad3ai0i76vh0eb4vu3h65a626k6ob4vc4vkizk6dm6hj5p3ibl5oj', '6hj5rljwh09j13e', '角を打って、２つの駒をねらいましょう',
    '７八の角が、６七の金と８九の桂馬に、同時に当たります。となりの銀も、ななめ前の金も、この角を取れません。'],
  ['n20', 1, '4oo3a056l36f6ry1dy4zf2a65vo2s34vv1hh6ks16q6od3oc43642oe9s1lb4352ds1nb1oodg03824vd1hz1oo2c71n74nr6h74kl5kx33j4l33h6dcg0pb0sx1hj4b82ag1l463772e1dw3zl3vj36wkhpexs2a64r42z9f8r6z93h6kli6rr5w23w03vi5vo383', '4421av36x47o2c6', '香車から飛車を守りながら、ねらい返しましょう',
    '香車が、飛車をねらっています。すぐ前の４五に歩を打つと、飛車を守りながら香車取りになります。香車は後ろに下がれないし、歩を取ってきたら飛車で取り返せます。'],
  ['n21', 1, '4oo3a056l36f6ry1e24vu16s6ks13g6gy0zv6od1ad40032u4rs1716kj13g5s41hq3zl1an4vu3dl3sf1hi5a62hb66n2z94hi3vi5rk3z3', '3w12dj6o630y4o7', '銀が歩に取られそうです。逃げながら取れる歩は、どれでしょう',
    '６五の歩を取りながら逃げます。５五の歩を取ると、５筋の飛車に銀を取られてしまいます。'],
  ['n22', 1, '4oo3a04s92s36km16q6rw1dw6v81hq6yt3oc3w06c06dm1e76va0em5lj2fr7kb1dy6rw4693sf32u6z22oi7r91s14vu3dl5a63h666n36f2zr1ad23i2313wi4df30y', '26t4dx5aq4am49u', '金が歩に取られそうです。その歩を取ると、どうなるでしょう',
    '６四の歩を金で取ると、６五の飛車に取られてしまいます。あわてて取らず、５三へよけるのが安全です。'],
  ['n23', 1, '4oo3a04s92s36km16q6rw1dw6v81hq6yt32u6vh0eb5303z33w01dw5a626k6h63h65l52dq4hi2vo4si36e3l93dl56l2hk6ob1z56rn1dx7cw0w05zj2e84vu4vc4vk28i6dm16y40i0zw6nl1vu43g36g4zf3z45z836w6a02kn5dr1037gh16y62t49u4ac49m56k3dl4w33oc4hi0b07jl0776h72j67gs2ko5ds0aq7cm0035e20hs7kb0ed4wi0sw79o03o7gp32u7d72rl5oh0pb2zr2z9306', '1wc18y24y5cu043', '角にねらわれた桂馬を、飛車で守れます',
    '６四の角が、７三の桂馬をねらっています。飛車を１つ引くと、横のききで桂馬を守れます。飛車は、守りにも使える駒です。'],
  ['n24', 1, '4oo3a04s92s36km16q6rw1dw6v81hq6yt32u3w026ke9s1l26va1ab4vu5sn6gyhfe5l54vk6kh3oc6z25rl6ob6ka6kq3z35s21e57r93dl56l2z96a00lh6rn3h62zr2za18y16y3p42tu34n24y09j13gfsy26m274272eqn2qfeg51s113p13v', '1co1g8etp0hy1zq', '飛車を打つと、王手といっしょに何がねらえるでしょう',
    '３二の玉へ王手をしながら、７二の角と５三の銀もねらう手です。相手は王手を受けるので、次にどちらかを取れます。'],
  ['n25', 2, '4oo3a04s92s36kq3oc5kw16q5oi1ab6h732u6vi1hi6kh36856l26k3sf1dw3w05k05ky', '6dz6gojsw5l50lq', '相手の陣地に、角を打つすきまがあります',
    '８八に角を打つと、９九の香車取りです。次に香車を取りながら、馬ができます。７七の金は、ななめ後ろに下がれないので、この角を取れません。'],
  ['n26', 2, '4oo2s356l3oc5kw3a06dm1hh6h7i6o5kw1dy4472xj6ry36f3ah2dr4v52z96kh16q2wh2vo', '1nb1i0dg02dj53n', '相手の陣地に、角を打つすきまがあります',
    '２二に角を打つと、１一の香車取りです。次に香車を取りながら、馬ができます。３三の金は、ななめ後ろに下がれないので、この角を取れません。'],
  ['n27', 2, '4oo2s36kq3a05ky16q56l1dy6ry1hh6h732u5a63dl7gs0ls4vu2z966n1ac7k426m6od2306kr3oc3sf1e772o0i66rq0eb6v836f4hi3h66yt2km4zf1lm5e14694ac49u4au3f63e31hh3aa0i54am1e72j60ls0m90lh', '1nb0hydg063c0p4', '２三の歩が、打った駒を支えてくれます',
    '王手をしながら、１一の香車もねらっています。２三の歩が支えているので、玉で角を取れません。玉が逃げたら、香車を取って馬を作ります。'],
  ['n28', 2, '4oo3a04s92s36km16q6rw1dw6v81hq6yt32u3w026ke9s1l26va1ab4vu5sn6gyhfe5l54vk6kh3oc6z25rl6ob6ka6kq3z35s21e57r93dl56l2z96a00lh6rn3h62zr2za18y16y3p42tu34n24y09j13gfsy26m274272eqn2qfeg51s1', '13p13v1co1g8etp', '大きい駒を交換して、次のねらいを作りましょう',
    '馬で飛車を取ります。馬は角で取り返されますが、もらった飛車を５二に打つと、王手をしながら角と銀をねらえます。２手先のねらいを見た交換です。'],
  ['n29', 2, '4oo3a04s92s36km16q6rw1dw6v81hq6yt32u3w00eb1mo1lb6vh2dj6h64694si3875kx', '4rk4s85p46obhfd', '交換したあとの、飛車の打ち場所まで考えましょう',
    '角で飛車を取ります。銀で取り返されますが、もらった飛車を６七に打つと、６六の銀と６九の金の両取りになります。'],
  ['n30', 2, '4oo3a056l36f6ry1dy4zf2a65vo2s34vv1hh6o616q3sf4694361e76rn2dq', '36x36f4422c236x', '歩を使って、銀を追いかけましょう',
    '歩を取りながら、４三の銀をねらいます。同銀なら、もう一度４五に歩を打って、銀を追いかけます。歩で銀を攻めるのは、得になりやすい形です。'],
  ['n31', 2, '4oo3a056l36f6ry1dy4zf2a65vo2s34vv1hh4362vo36x3684s91365v51ac6oc1e74ac44272e2z96a02dj6yv3oc6rx4686kq4yx4vv22z5w2iia5vo50252ziia5v536y', '44246846r46936x', '相手の角の、逃げ道を見ましょう',
    '４五に歩を打って、角取りです。今は５三に歩、３三に桂馬がいるので、角は後ろに下がれません。５四歩と逃げ道を作られる前に打つのが大切です。'],
  ['n32', 2, '4oo3a04s92s36kq3oc5kw16q5oi1ab6h732u6ry2dj6kh42g4zf4kl4l3ieh5s25hu5vo4697dg1dw5hm36f3w00ek6oc1hh6va2oi6yt0i65a61vu72o2s34dx1dy3sf3kr6rx2vo66n1s056l3rx4sa6du3sg1wc2w61036d44ju28ii3y', 'dxy1ac6hi3p311u', '角が取られそうです。先に指せる、王手はありませんか',
    '角が龍にねらわれていますが、金を取りながらの王手が先です。相手は王手を受けるので、そのあと７八に金を打って、角を守りながら龍を追えます。'],
  ['n33', 2, '4oo3a04s92s36km16q6rw1dw6v81hq6yt32u3w03z36vh1e76o226k4vu4vc1mo1l26kr4t35lji7k5l52ds4w34477jljvt3tj2z96h66dl34i32u34c75s7j36dk2zq1hq79x6oi6o275s34i4wjeu76nl6oc36f23a4sy1zp1e21em1dx1y0ib45oh1z56h54sy4s93o4dn75k500a53o72e7o77k3jil', '530k3c6vi7kb0ao', '相手は、２八に金を打つ詰みをねらっています',
    '２八に金を打たれると、玉が詰まされてしまいます。その金を、３八の馬といっしょに支えているのが、３六の桂馬です。歩で取れば、詰みを消しながら駒得になります。'],
  ['n34', 2, '4vu2s34oo3oc5kw16q6o61dw3zl1hq6kq1ab6ry0ek5302oi5zj1dx33c32u3430i743g28i5r31s134i32u33u3a028i1711mg1l23a74kl4l34ju5lj2fm4l43a05ke1hq06034o6ob5si5s20w0dmp2xj07e3vh03m36f4s94o70w13o24wj', '40i3zl3z36k842o', '飛車で香車を取ると、取り返されます。まず受けましょう',
    '５六の香車が、飛車をねらっています。５五に歩を打って受けるのが正解です。同香なら、同飛で香車を取り返せます。'],
  ['n35', 2, '4oo3a056l36f6ry1e24vu16s6ks13g6gy0zv5s442o1mo1l26od1373zl2ds6kj3x36rq4o75ky2b35a636g4vu32u33c32v40i1i74zf4yx4zo4425v62vo5024yx4zf3rx4lz4426r64o6', '4s828i3w11ad33c', '金が歩に取られそうです。その歩を取ると、どうなるでしょう',
    '７六の歩を金で取ると、３二の角に金を取られてしまいます。６六へよけるのが安全です。遠くにいる角の道に、気をつけましょう。'],
  ['n36', 2, '4oo2s36kq3a05ky16q56l1dy6ry1hh6h732u3sf2dj4l34695a60lr6kh0hy4dx3z37gi2oi4zf3oc6k84kl2w6i3yen11z51xu6d3dn779c0601s0', '13e09e0az0as0ra', '香車を守るより、玉の近くを攻めましょう',
    'と金を玉のほうへ寄せて、６一の金をねらいます。９九の香車を取られても、玉のそばを攻めるほうが速い場面です。'],
];
const read = s => (s.match(/.{3}/g) || []).map(x => parseInt(x, 36));
const PROBLEMS = LIST.map(([id, kind, moves, pv, hint, why]) => ({ id, kind, moves, pv: read(pv), best: read(pv)[0], hint, why }));
const movesOf = p => read(p.moves);
// 今日の1問: 同じ日なら家族みんな同じ問題。とびとびの順で、36日で全部をひとまわり
function daily(day) { // day は 2026-12-30 の形
  const [y, m, d] = day.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 864e5) * 13 % PROBLEMS.length;
}
const api = { KINDS, PROBLEMS, movesOf, daily };
if (typeof module !== 'undefined') module.exports = api; else root.Next = api;
})(this);
