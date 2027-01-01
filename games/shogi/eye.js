// 盤を見る練習: 符号・王手・ただで取れる駒を、60秒でいくつ見つけられるか。eye.html とテスト(node)で使う。
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { Game } = isNode ? require('./engine.js') : root.Shogi, Tsume = isNode ? require('./tsume.js') : root.Tsume;
// 局面のもと: コンピュータどうしの対局。1手を36進数の3文字で書いたもの
const GAMES = [
  '4oo3a056l36f6ry1dy4zf2a65vo2s34vv1ac4ac16q3sf0el6ks2ds7kd4695kw1av4s93oc6h64d462u1dx3w02ru4362ek37c36g36x4t340n3zk3zl6vr56lgjp4rs4o71nb1oodg04kl5kg33j4l03pu4vi4kl4l42dj33l3306ob57c72v2zj4syjlgexs2a51oo7ye3wz3a6err23023r7v4cyd0as2hd49k3a14pg5oi39z0ns0k2fwmizz2511am15h0ebdxx1ac2521e51cm',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt0eb3w06c06dm4695l51e77kb79z4wn4w94vu79z40n2dj6o25op3sf32u4rsjax6od7a07dj13e6va2vo2w62vf3te07x6rn6he4zuj0pcoi75s3bn1l2f1d2ds4b836g7npk014xs7gq6o47kb7k35p25rm5rt5rk4pj6om3dlf8r2ko2w6i3z3sq26k11u2v64rq4on5rk4t07de1z52zr2z9cqyjao6oc7h15p0jbf6od6dk6l14sz6h6ib45oi6gw6kz5nz6rn7kl6v85rt6yt6kh6vi7rr72e6v6',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt0ek3w04696vh6c06dm1e74477o75kw52i53032uf551hh42h1ai7kb2dj3ahjil6va2oi3tj0i64694465621e75zj3zd4s84rs4rq1udf1s2dq28k26l27o13732u0w002g36gcqo33413540n4t21m00wb3874b72dsf574rk1jq1hi1i1',
  '4oo3a03sf2s36h23oc6rw16q4ox1dw4s91ab6kq2ru7k432u6ry26k4zf0ed5l52dj3w836e5kw1hi4l33dl56l10c3ou2z943642o2w63vien13nu4lu3102384ny1at1ac3ouj736ks4rr4s82oi3sg0em09k0d42502311g616s0aq0b01hq5oy5oi40k6nt6e06ky5p17k3gcge1yj7d6kr78l7h47gp7gs7a07de5oy2a61370d11vv6gy1g21av5le15h0wj1lbj3s6h76dy5kxk094l47nu2xj0ztejh',
  '4oo2s36kq3a05ky16q56l1dy6ry1hh6h72z93sf2oi4vu3h66kh0lr72e2kn4hi4df5a659o7gi1s15e132u5300hy6a00ls5af3o26k8i05dhc69i2lx2kmf9s7yw2fof9sd5k0hw4qw5965z80ed4og71x4l35dr7rh5aq6z27yf72u72o72e4440uw0k3hvs3x25kfill5zj4vb6oj5v53431ci4s85yz1jr5w46oc5045s34456s4jhu6ob6rp6rn4wj4vk4vd6nu5047nn6rg6rx6vq',
  '4oo3a056l36f6ry1dy4zf2a65vo2s34vv1ac6ks4697kd3oc4s93h64ac16q3w04kl4l34ju3e33dl3eu1hh2j62ds49u39z563i3y5o12hb6yc42of282dj3f62l56h66d35lj4lz4l44lc5lj6366rq5ke5kxjlp1nc1g76ys6du6d440n5kw6du4vtjwg3zl761dcg4b70k70ele4l0no1e71dw1l31jrf4y2hm1hs1hq5764yx11u63662u7rs6rwiiacqy5rv5s2k3y4ac5p25ve5kp3840i700129y4yw4421jr1dx5rm1ll1xz15h13n1376ol7d71qr1oo2mr2kx2a72ap6uz57656l4ev59w6377h0khp5l75785vp5l66l25034vv4oo4sajea5rl6o46o25056rejhw6v8ilo7np6vr',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt1ab3w0iz46dm3h66va2kn7kb1dy6rw49m56l3mf5l5iln5zj0wa4hi5k45kw53o6o40ek4t32dq4ak1lk2sw3dl4si49u52o56356b1dw3f80pb4rg2j62tw16x15j3dlcqz0b03ec2j61353dl0az47s6rp2xg3sg53o7k43vu1371hj1zf3s73sf2fr40k4pe4oo2z92z84rh5ojj3k00u32u5zm3yw3y83z32j6jeb6rw2hc3x30lrejr6386z2kl97ye4er6z46dd34j1710yg0cy2xg75sdul16rcnd24zdy71i12j80p20i53130742hb1dx1on0k80d00aq1ld2fp2ds2a61lkdfp',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt0eb3w01dwe9s1lb6ob2dj6rn4696vi2oi5l51hi6dm1vu15j1032zr13eeqm230erm07f3v91s146f0pc3sa5p311x0ea24ygqhdud03o03u04p2sm41t2os6g909k6dd0ek5kw0hw0i6cn640n53n5h46ae4on1sr3sf2tu5k81zm31107o4lw0hu0i70hs1on0r91ld1jq',
  '4oo2s36kq3a05ky16q56l1dy6ry1hh6h73dl3sf1ab4hi0lr6kh0hw3l93h66va2kn5a63684dx4df4eo55s2lo2ko6364dw4zf1hi4oo4b76yt72qdhcklj66n5aq4amit12fo2dq2ej2dr2dk5w45voilo6rx1e52hk1hq2fo1dx0k61am5z82hb1xv1vu15j2e1eiz0i50uw0nr1n91i0d8w0lr6o647n56k1n9ebs0uq2jb1jo1ld1l2fx57dk7gijwq2ap0lh46s5lg6kjk3c7gi7o67nw7gp7kj7rq7rh7kb7o55zn6vm7vc',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt0eb3w0iz46dm4697kb3br5p3iap5oi6hj7g97gh7gs5p47kbgjd5kw42v6va2dj5a61dw6oc0ek6rp1l27k43op4l33vp4zf3zb5vn3vs6od3oc3ou3on6du5hu5hc5gl6du6gn5p37cx6rw5hu6l3j077cy7cw4m03pu5gu79m79540k4vv32u7no7h36d35uw6vi4kl1xu1vu4l43z33zl34i33c2s323j5hu6kg6ob6od4kc5vpj075lj79c4l45hy1204l3h6y76104u6zb0d21ac1at1am001kli7gi6z766n72o7yr62v7635z17ns3ir3bm59ff1d2ds4am3a06vp56k2fm0lr5ao49t7v64t06kj7kl5kyjf06377no56l59n6z376f6du7dk4s8j0o3sg',
  '4oo3a056l36f6ry1e24vu16s6ks13g6gy1ad6kh16q7k22z93sf2oi3zl4696kq2305l52s34l32a63ou42o4hi1hi5a61712sl3yo5ds1s1ejg1vv4wi2eg53052i6va13n5393h666n4df4am59o2ej2dj3bmit14pj32u2pb1xu2tu3f8ejg07f46r3o23ob5aq11u62mcqy03m23p13711x',
  '4oo3a056l36f6ry1dy4zf2a65vo2s34vv16q4362ds36x36g37k36f2c76s26rw34nfx32e82ht4nz6dm47m7kb3oc42h4kl4l34ju5kwjvy4oo6h56od4ox2c7310dcn4v24vd63662u4vj4vu34n32f32u11u44753o52icqy5yr5z153o6v850562k4vd5w26z65si1wx4m05zm5zjiia5vn7v97npihf2c41dw3tj3122zq2z97rq6vr6vijin',
  '56l2s34ac3oc6h71hh3e33dl3eu2j66xu1dy6kq1oo3f63dl3eu4kl2j60ls4l34ju5hu1wu5303a03aa2dr46936f4a23f646j2z94oo1366ry1ab40022z5zj2a54s90hw3w03bm4dm3vi5l52hk3w830y18y3h659o32u4yw4df56d3vicy41hh16r3is7uc2vp13g42o43g382euh26v03v42o5yq043enw0751780hu3841lbdy803p13g3nl26l26m1zf11w2ty5le5kx5zo5z82sl2s423h0600yecxt2z91xw1vt1wc4b86rg2oa0031hs0zk1dy1cm2kn57655v1e51ee38315ee1s1e713e1cj5734yx4zf4rr4s83z334k2a60rb2dz1aj7h27gs3h5ex32hk2fq',
  '4oo3a04s92s36kq3oc5kw16q5oi1ab6h736f6ry13e6kh3h64l34kl4l46du5l5jwg6a06dl2tu69sejg07f1030aq13e42o0az0as120077gay11v42t3823s94ju4km2oi1xv1s1cr70aq00146904u07g15f0eb0751dw0w02tz1s91ss3bo1hq0022s22o01xv3pu2ds2sl2a5ejg39z1zn40k6nt6db3ob0ew2385hc5gl52i5302kn4vu32u3zl3dt33c1lbeu72dg47n0ew17946a0ek0ed46r40j5si4wi3bo0pc34n1hi1na',
  '4oo3a056l36f6ry1dy4zf2a65vo2s34vv1ac4364696rq39z6kq3h636x1713zl1ak5l516q4s92kn5a63dl4vu3oc66n2oi3sf1oo3w01dx6od0el7d74kl4l34ju6h65hu7cw4vi11u1s1cqy3zl0014vc0w06dx6ddj076dm79y5si4kx5hui3y2ao2ap2j73yo5052eg4am49u7cw7d51s97937no7gq6rw7614ac4pf4444rc38236f5oj5w25voi7j4s96k86uz5786yt6vp7gt63666e6zb56m3bo',
  '4oo2s36kq3a05ky16q56l1dy6ry1hh6h70lr6va3684ac2dj6yt0hy6kh2vo7gi1z572o3v84s83h67cw2oi4hi4696a02z96kq32u5l5i7b5kg3oc5a63vi3bo0lq5dr1g4e1t1dy66f27479w2za56u52i4vu36f6od5yr5zj6vm3bm42g43g42o7uc53o2fo0lh4zfjeb6rn6ad436jwf4l34kl1xu1vu6v8i3y2tu0433sf3ryejg1vl4ooi063vz2375sk1jm33biad24y230eqn24930y2z93x13a66rw5ozdco0p22w753o5z83065vg6k96kr47o6nv5045oj4sy4op4ke4rz2tz3tf3se5o04rq',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt1ab3w01e5e9s1l26ob2dj6va42g4zf40n436js86de6hf6gw79k5oj4695kx3dl3bo2dqe8x1lb4l37615h44084vt33c40j3mc5o73tg3sf5gk5h549u33c32u4z54pf6dmj3j46q6dd6d376d79c56356l2z92zr2vo2w63oc3ou1ad2tv13ecrg2vf3te3rx4pe4o6761j3j6ry6dd3bo1hs7k80w02xj3a03ai5p02fp0lr1jq',
  '4oo3a04s92s36kq3oc5kw16q5oi1ab6h72oi6kh1dw3sf0ek6ry1hh3w02ds6nt3kr4vu3dl5305js5l52o00d31xzeir1vu15j2s3cy34t35zj3sg5a62dj4dx4rq5oj37456l1s14ac2vw6oc2z91vni745kyi715s43tg6kaiau5oi6l26rn5o81sj6dx3e375sf4y02b10263662u4h04hi4vt00a52p1i11hq0rb1e7e9p1jp3f85yr5z842g4zg34k3zm3vie5e1hi1hs',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt1ab3w01e5e9s1l27kb0ek5a60lr6rw1hq6va4695073fb66n13e4am3h64si2ko5l51dw4hi36f4l342o3zm1aj6dm2a64zf32ue941lb43613h4vk79z7cwibt6dm6gp7dh4w14vu39z0d31hn36x4486h636xf8r2kneir42p5oh5047ut52i6z2ilv5z853m5vg49m6vm1eq103ilv5z953m53052h52z51r1jm1hh7rn6vm03uked7rhjhu72n7r92fm66r66ejhv6ym66u',
  '4oo3a056l36f6ry1e24vu16s6ks13g6gy0ed7k442o5l53h672e3683w8izk6dd16s6a02z94t31oueuf26k3sf23a5kg5sk6oc63b5s3kal40k1796h74pi3lk2oi6jo5nz5oh5ot6h64op24y26k4ly3vz7cw34i1791755ky3z33zs1l24sy2av53063a6o734i6y06yl6yr23a6ka7rr6vahfy6o536f5li7qo7k36z23ou55s7nw7ye7rh6375zjkhp6vi5zk5z95ys2c77rs6dmjim5o82djfx35305ky3x04s81e459d5vp4kl49k2c22a64hi4df4ad4ab3ou6vm3w03vi5lgked5dr4t03w8j3k6gw7h16kh6nv5ky6dz4l45ojenb1z52tw2s33102z94syi80',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt1dy3w02dq6vh3dl3sf1e72zr1ameqm23030y13p6ob24yeqm22z30y13p3wi1oo6rn24yeqm22z30y32t5nr3oc5l50ed3w80w053036g5z83z3enb1z5eqm1e51zp4sy104ib45780sw3as0i618y16r24y1zgdud16s1g80edeby2dk0pd0k80hz0hw02g09ecu80d40aq0b002g0eb1g31addj42387gz4sy13e32t1zf19024y1dw16x0i5e1t1eg1cm1hh1e51lb2a60pc1qv0lj1e4',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt1dx3w00i71mo1l26ob4696va2oi6rn1oo5l532u50740n6dm36w6z22dj3sf1s12w61vu1zx3z34vu1zg3zm1ab15e0lh36w36fcuj4pe0d3103136i7j5kw1vu16z1031ak1ai1ab1am09k0gncxu0hy1jq1hh1ab1g72c60lr2dz2dq2c40p20i50nod1z2vo1jr0snexb3dk36f0p43340sn3z32ea2eg2ds0lh0rb2di1na4606he6d43oc40n0w01m01l40np0sw1na',
  '56l2s34ac3oc6h71hh3e33dl3eu2j66xu1ab6ry1dw6kq16q7cx3h64zf4kl4l34ju6h65hu7cw0ek4360w06du3ou3f63dl5hc2kw4b60i63e363662u1l26yl2sl4oo3dm5304de6od3305a63e44s91e766o3a74hi3pu5e12le56u2zl3p24ri5kx4b64ac52o2j60ls5z83ar4dx3f656349u4ac4df4e63iq47m46946j4624bc4df46j7rs6rwki61xz3f35306xu6vm5035v75v6ihf56u52i4ac57752j52z6zce8p1l25yr7uue9g7rp7k4ea720553n57c3f84zg1z53ea6he6go5le5kxjhv2hu1hs1i11hh1nc0i70pc0noe9g1hq1hs1hh1na1e7d8n',
  '4oo3a04s92s36kq3oc5kw16q5oi1ab6h71dy6ry2dj6nt3h65a60wa6d42z953042g4hi3yo72e2vo7gs2oi7cx32u7kd1z556l3vi4zf4yw3w03zm4003z305z24ydj50w002g0d3dj463b34j3v8dy71ad4syjp972o63c3w04sz6h7khp1jr0k415i13713dill5z87kf5w76l26dd7d869s6o203v09i3nl5s328i26df4f5ve34i5yz2736dy5dr26l2fo79m0ih0as1dx7616ac6a04l25hc',
  '4oo3a056l36f6ry1e24vu16s6ks13g6gy42oe9s1l25s41ad6od0ls3sf1713zl3h65l53dl6kj1ou2jb1ht1i11hi4s92dr3w04694hi2s33l92ko4l30w03ou36g0k87rr6va5se5s27o57r93z47ny63b7kd2djex13oc2dzji52l46yt2tv0zm5p036w3dm7yedng0zv1xu1vu36q6z62tx1031xx07e11z',
  '56l2s34ac3oc6h71hh3e33dl3eu2j66xu32u6ry1dy6od2z97gs16q3f63dl3eu2302j60ls4zf1ac7k41n6e8p1lb4363z34hi4kl2j61ow4l34ju3l926m4oo2vo5hu3ou5l510l5301z55zj1ee4ak0wa46r6z63sfkhy2w62vp72o4pee8pi7j0ls6d46dd2j62zm3rx2xj26leql',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt2dj6vh1e74vu4693sf0em6ob1dy3w02oi6ry1s13zl3dl5oi13e7ra0wb7ny49u6kq3oc4hi36f5a63h666n07g5l513d2zr2z93094df4dx5aq18y16q24y07g4am49k5ao4pg5dsj736ji4ph3boi7je8x6k86kj7yw7r8hxs0sw4s55oz4hc19116q17916r1xx5d95e007f18916s2oj4pj6o25sk6rx4ia12015h24y2304hii3zfeyk3e0ya4wj5oj0w01sr1s9egdk6p30z1at1922a507g3wz5rt0ya0rc1s9136iln5z91hhg072dq46a3bn5av1ef3at3a03aij6v36p2bb4yo6ol3bo2dq47m7nw6v87rh7r95oi44436geqm32ueuh44232u2e82an',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt0eb3w0iz46dm1ad4vu5sn6v6hfe5l54vk6rx4s16hj4695303zk72e52i5392dj3sf33c4z753m40i36n6v84684s242g5a6ieh6yv3dl66n49u4zf3h66a02oi7uu1s14hc1dw2p94yy4gr46q7d703u7gh6ka52l52i53f7cy7cw7o815j0zl2fm0pb1i01hi2fm2drcy3k0d4am1lk2qc0wa3bm47m5v70el1vn5l6dnf09g0wj0w00wa5h4f1d2ds2ej2dq4b73f61s949u4443a04vv3846hh69j5o14sz79d6v36viib46s86z96z35285za6zb5vg5sm',
  '4oo3a056l36f6ry1e24vu16s6ks13g6gy16z5s41ak7kd16q3sf0el5l54694zf2z94l31hi6ks2s34ac42o4364263e32axf4y2hb4au3684421ls4ze1dx46q6s236y3f646jkasexs2a60ns0lsd9m0k81l27rh2hc2dz1ll7v20np1jp11z4pgcneizz6dm07747n34nf1m2dj3842a71cm1avdy8',
  '4oo3a056l36f6ry1e24vu16s6ks13g6gy1ad6kh0zm5s42oi3zl3kr3sf1s14hi4h04i03o20ya3ma3l90w0dk407e2qa5ea5e1i055ds4444vu16z4zfill5zj4ia4l2i0d5da0ekefv2s311v4693bo0i6e8x1l2cqy53o6o616q1w23oc2qa4kl4l242o43g2ds5zm3a053042p4355zo7rh2dj3ah2a52ap29x3bp4yff1d3pu3la7o51g61f61eg1dw6rn1am1g80eld5a',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt2z93sf1e73w0iz46dm4pj5p3ib35oi3vi3w94pj49z7n3f57ibx0pl7957d75op0sn5rt4b847o6s34sa1oo1na0sx1hs40i1l23fb1am0p42j64de3zk4hi42w6vi3h65643dl24y23tf8r2kw1on1lb0sx49u46s4693bo2hc0i00i51g6',
  '4oo3a056l36f6ry1dy4zf2a65vo2s34vv16q5l51ac5v53oc6kq4kl4l34ju6h72vo7gs1z54ac4oe56u4kv4hi5hu5ds10u4lu2dj6yc42o43642g5hd3v86od5k75kn4pg4oojrk3ov6a07cm5hb7kb6hf76c69j38236f4wk3z452z5rd1g2k015s21dx6ks6db3840el5vn6hj7k2k3l6rw75s4sa4rs4s92c23e336ff4y4so5sl5kg3eu40k3aaii05v77js7r87o66vi57862t5vvd9d0k53756vp56l4b659w5rve5c6394ad6oc3aj4vu4421ab1e71e51jq1hq1i12fm2e92ja2hk3ib3a12fm2dr6z66l04z52c41ac1g60b14ba49v49t3fa56346q',
  '4oo2s36kq3a05ky16q56l1dy6ry1hh6h71ab6ks3oc6od2oi5a63684vu2dj4zf3kr7gi3dl7k432u4dx1s14hi4h04i03z32qa0yaefv1s934k4vc5vn26ke1r1ee4vv2ru6kr0hw5e146853027e4360gi5zj2z934i07q3th10c2zq2voen22ru13o42g43535u36x36f21j1wccno2310w02s31s91xy2s24wk7cy2s35sj7rr6o63maeu74h01ee1dx4vu5d95ds30y0d44ia6d25046kj5sj6rw6z2epvklid2p0lq7gi6z41g21e72hh1n72c40p20nq',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt32u3w026ke9s1lb6ob36e6rn2vo5l51hh6h63z36vi0774hi7dj7gh6kq6kr7a02zr2z90k7j0p7kd75sfid4sz2zhj7410e0zm1co7k87no5scdn11z52ru5kq1zw5h434i1e724y5sk7rh11y2z85o75ni5oi5i01ze5o74wl5h54lu4l33pu3ou2tu3s50gn19216sdud11y3x01w4euf274eu726m3za34o33c32u0k80waex13vj3871oweu81l21ci76gd1ph547kj5gt5sc5rl30y5le42f40i33d4o7eqmj3s2xe15e13g7ghen12oj0zv0zt1045oy5ee6gn4if5hw00aj7d6ad4lv3z35oi2ae3ob39z2dj3f80pd2ap0lje5e',
  '4oo3a04s92s36kq3oc5kw16q5oi1ab6h72dj6kh2vo6nt1dy5302z95zj32u6ry3z372e36f5a63h67gj42o6d41z56ob4kl4l34ju6gy4oe5kx5hu7cw3sf66f3o44pej073sfi790600d2cn579c6hf6go6kq6kh6ks76134k4pg6gy79z5kx3rxe1r1e515h05u03k09fcy30as15i1ab07fix53832c3exs2a60aq2306go6db6blizz6dd6ag5hc1xv4lv4k34hj3mb4kti0v3se0b121g0ebcr82xi4o62tw',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt1ab3w0469e9s1l26ob0ek6va1e53sf3oc4zf13e5l50zv56l2dj4vu2ru4hi4kl4l34kc6de5hu79c4vi5vn4kx6a00lr5a62su3pu3do15jj076dl5hu5hc7h34l3iiz5vp55u6vi09ieq3jlg7114au2sl4sy4ry2vo2w63aj3130w0ejg2zl2zr3874og1hq0wj32u34752i53049k03t16qeqm23023j1ac42d6he6h63h647q46846h3fa08a36f5762dsen12oi1s21lb5oh1hi2oi2ko6rf1eg3sfiln5zj2dq30y3aa46r2a5eqm3dt4ac0lh26t32v32u0pb2c71hscyf49u4ak1lk2an34i3bn3dl1hz1hi0k80lrd9d0ls1jp1hj2fq0i71cm',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt0eb6vh1e73w06c06de4t35lji7k5l50wa4t338737436f4t31hi6kq2a64l37o73sfhcd3zk32u4yw42o3ou4yx4zf1ef2sl3sfejg5hu79c4km0wj0w0120j076dl5hu69s4oecqy4bb7d7jaj0w10lq11u6d36db4rzcqy2z92zr3sg3wz2w60092oidog1oo15e1dwcuj0ed2tu2djejg1ac0aq26k1zn3rxeqm2a51at1am1ai5oy0w01ee5hw4km0ztj7d4ju7cyeqv4pi10u5kf26t0k51ee1dx4ju4oz0zx4kv4ju5p43sn6go15jiexfbf4sy0ut0pb5w65kq5ke5kx5rv7a028iib45oa0yb1wb5o8dxy7611e51ef0wji14ejq26m3tj0xi0wj3130go',
  '4oo3a056l36f6ry1e24vu16s6ks13g6gy0ed3sf42o5s4iz46dm2s36od16s6kj2z95a632u4hi0zm7cx3h666n2dj4ac7o763b63162u6vr56liit52s52z5307rs5lj1l26zbhqm30m1hq2c21ab3l959v4l42a55ke26v5y623a3zl62d6re49k4am4al33c4wk3zwj756kq2fq4ic32t2st07f5yg4wi7cy52j40i3vj6z862b6k84o733c5nz7k2iepeu726k5s45rt56k36g5ae6z92fm2ds6oi5oa5l55kp3785p079m36g15i13jdr01365l87ye1g818y36636e37c0k8f1c5a53a056d1cm5ys47m2fm2ht29x28m62k3f61n617a1vv1ll7ul6h54t05kx7gv4s8k6x4og6ob15h2s34ic3kscqz',
  '4oo3a04s92s36kq3oc5kw16q5oi1ab6h71dy6ry36f6nt2ds6kh2z95a62vo66n2oi4am1lk3sf3dl2ln2kw2w60w03w04pg5oi4kl4l313e4op2vf3te1zx2zr1lm2tw1s9djw07o0zt0aq13e6he0az0as02g07723i23130y32teqm23030y1ateqm23130y13pdj4k01eqm22z5oj2zj6oc79m3ou2ds2sl3x03vz3vi1xw0aq03t09e0751ab0zm18y30y2zr1sa3pw4s83vi2oi4rr4s94pj5p26l26kji795kg2pb2j72kn6ae3x44sy46fdcp76175r49m6va3sa56l15f4pe3l24l446c5303ze4vu33c3la3ob5042zj4ac4nf3e31hh4b83dk0snjzj4pg2vy7cy4o54op5hw79mjsn7614nx7k4',
  '4oo3a04s92s36km16q6rw1dw6v81hq6yt1373w0iz46dm1lb6ob1hi6rn2dj3sf0ek4l31vu5l54695073fb6vi36f3zm2a72w61dwen11zf2xe2voco84pe0w0i7j1vt6k82vn6hk09k0lh5774de5a61903rx2xe2smj0h4dx21h1wc75scqq7k27rh2z86hj42g2zr2z924y4pf4w111u10332kdudi7j2wh5e02yy6du1akjwg1e51dy0np1hs1na2dr2hc3a03dl'
];
const EYE_MS = 60000, FINE = 3000; // 時間と、まちがえた時にへる時間
const KINDS = [
  { id: 'fugo', name: '符号', text: '７六はどこ？', goal: 20 },
  { id: 'oute', name: '王手', text: '王手を全部さがす', goal: 6 },
  { id: 'tada', name: 'ただの駒', text: '安全に取れる駒', goal: 8 },
  { id: 'tsumi', name: '詰み', text: 'もう逃げられない？', goal: 12, fine: 8000 }
];
const to = m => m >> 7 & 127, pair = m => m & 16383; // pair: 成る・成らないを分けない「もとの場所と行き先」
// 王手になる手(成る・成らないは1つに数える)
const checks = g => [...new Set(g.legal().filter(m => { g.make(m); const c = g.inCheck(); g.unmake(); return c; }).map(pair))];
// 相手の駒のうち、取っても取り返されないもののマス。take は取れる駒全部のマス
function free(g) {
  const caps = g.legal().filter(m => g.board[to(m)] !== 0), ok = new Set();
  for (const m of caps) { const t = to(m); if (ok.has(t)) continue; g.make(m); if (!g.legal().some(x => to(x) === t)) ok.add(t); g.unmake(); }
  return { take: [...new Set(caps.map(to))], free: [...ok] };
}
// 棋譜の n 手目の局面
function position(i, n) {
  const g = new Game(), s = GAMES[i]; let last = null;
  for (let k = 0; k < n; k++) { last = parseInt(s.slice(k * 3, k * 3 + 3), 36); g.play(last); }
  return { g, last };
}
// 詰みかどうか: 詰将棋の最後の形(詰み)か、そこから駒を1つだけ変えた形(王手だけれど、受けが少しだけある)。ans は受けの手(行き先ごとに1つ。詰みなら空)
// 同じ行き先なら、盤の駒を動かす手が先、打つ手はいちばん安い駒
const ways = g => [...new Map(g.legal().sort((a, b) => (b & 127) - (a & 127)).map(m => [to(m), pair(m)])).values()].sort((a, b) => a - b);
// 打っても、王手の駒にすぐ取られて詰むだけの合駒か
const vain = (g, m, c) => { if ((m & 127) < 81) return false; g.make(m); const bad = g.legal().some(x => { if ((x & 127) !== c || to(x) !== to(m)) return false; g.make(x); const end = g.inCheck() && !g.hasLegal(); g.unmake(); return end; }); g.unmake(); return bad; };
const only = (g, s) => { if (!g.inCheck()) return false; const v = g.board[s]; g.board[s] = 0; const more = g.inCheck(); g.board[s] = v; return !more; }; // 王手をしているのが s の駒だけか
function finish(used, rnd) {
  const pick = a => a[rnd() * a.length | 0], P = Tsume.PROBLEMS.filter(p => p[0] < 6), mate = rnd() < .5, far = !mate && rnd() < .3; // 5手詰めまで(長いものは、手順を出すのに時間がかかる)
  for (let k = 0; ; k++) {
    const i = rnd() * P.length | 0, id = 't' + i; if (k < 300 && used.has(id)) continue;
    const p = rnd() < .5 ? P[i] : Tsume.mirror(P[i]), g = Tsume.load(p); let last = 0; for (const m of Tsume.solution(p)) { g.play(m); last = m; }
    if (g.hand[0].some(Boolean) || !only(g, to(last))) continue; // 攻めの駒が余る形と両王手は出さない
    if (!mate) {
      const all = []; g.board.forEach((v, s) => { if (v && Math.abs(v) !== 8 && s !== to(last)) all.push(s); }); const drop = (last & 127) > 80;
      if (far) { // 打った飛・角・香を玉から遠ざけて、間に駒を入れられる形にする
        const t = to(last), kg = g.king[1], dr = Math.sign((t / 9 | 0) - (kg / 9 | 0)), dc = Math.sign(t % 9 - kg % 9), v = g.board[t], room = []; if (!drop || ![2, 6, 7].includes(v)) continue;
        for (let r = (t / 9 | 0) + dr, c = t % 9 + dc; r >= 0 && r < 9 && c >= 0 && c < 9 && !g.board[r * 9 + c]; r += dr, c += dc) room.push(r * 9 + c); if (!room.length) continue;
        const s = pick(room.slice(0, 3)); g.board[t] = 0; g.board[s] = v; last = 81 + v | s << 7;
      } else { // 駒を1つ、取りのぞくか、ちがう駒に変える
        const s = pick(drop ? [...all, to(last)] : all), v = g.board[s], t = Math.abs(v) & 7, side = Math.sign(v), swap = s === to(last) || rnd() < .6; g.hand[1][t]++; g.board[s] = 0;
        if (swap) { const n = pick([1, 2, 3, 4, 5, 6, 7].filter(x => x !== t && (side > 0 || x < 6) && g.hand[1][x] > 0)), r = side > 0 ? s / 9 | 0 : 8 - (s / 9 | 0); if (!n || n < 3 && r === 0 || n === 3 && r < 2) continue; if (n === 1 && (s === to(last) || g.board.some((x, q) => x === side && q % 9 === s % 9))) continue; g.hand[1][n]--; g.board[s] = n * side; if (s === to(last)) last = 81 + n | s << 7; }
      }
      const l = only(g, to(last)) ? ways(g) : []; if (!l.length || l.length > 3 || l.every(m => vain(g, m, to(last)))) continue;
      if (g.board.filter(Boolean).length < 4) continue; used.add(id); return { g, last, ans: l, view: 1 };
    }
    if (g.board.filter(Boolean).length < 4) continue; used.add(id); return { g, last, ans: [], view: 1 };
  }
}
// 問題を1つ作る。used は同じ局面を2回出さないための覚え
function build(kind, used = new Set(), rnd = Math.random) {
  if (kind === 'tsumi') return finish(used, rnd);
  for (let k = 0; ; k++) {
    const i = rnd() * GAMES.length | 0, len = GAMES[i].length / 3, n = 16 + (rnd() * (len - 16) | 0), id = i + ':' + n;
    if (k < 600 && used.has(id)) continue;
    const { g, last } = position(i, n);
    if (g.inCheck() || !g.hasLegal()) continue;
    let ans;
    if (kind === 'fugo') { do ans = [rnd() * 81 | 0]; while (ans[0] === used.sq); used.sq = ans[0]; return { g, last, ans, view: 1 }; } // すぐ前と同じマスは出さない
    if (kind === 'oute') { ans = checks(g); if (ans.length < 2 || ans.length > 4) continue; }
    else { ans = free(g).free; if (ans.length !== 1) continue; }
    used.add(id); return { g, last, ans, view: g.side };
  }
}
// 保存: { best: { fugo: 数 }, last: [{ t, k, n, miss }] }
function readEye(text) {
  let s = null; try { s = JSON.parse(text); } catch (e) {}
  const best = {}; for (const r of KINDS) { const n = s && s.best && s.best[r.id]; best[r.id] = Number.isInteger(n) && n > 0 ? n : 0; }
  return { best, last: (s && Array.isArray(s.last) ? s.last : []).filter(x => x && x.t > 0 && x.n >= 0 && KINDS.some(r => r.id === x.k)).slice(-20) };
}
const api = { GAMES, KINDS, EYE_MS, FINE, checks, free, position, build, readEye, pair };
if (isNode) module.exports = api; else root.ShogiEye = api;
})(this);
