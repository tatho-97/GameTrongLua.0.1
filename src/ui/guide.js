// Lời bác Điền: mỗi bài là một cuộc trò chuyện, đọc từng câu.
// Số trong game lấy thẳng từ economy.json nên sửa giá, sửa định mức thì lời thoại đổi theo.
// Kỹ thuật theo tài liệu khuyến nông, nguồn ghi ở docs/co_che_game.md mục 13.
// Thuốc bảo vệ thực vật: chỉ nói nguyên tắc, không nêu tên thuốc hay liều pha.
import { E } from '../sim/core.js';
import { growth, stageAt } from '../sim/season.js';
import { DOSES, advice, openSeason } from '../sim/advice.js';
import { riceNeedKg } from '../sim/household.js';
import { dayMonth, kg, num, vnd } from './format.js';

export const GROUPS = { dau: 'Chuyện chung', vu: 'Vào vụ', cham: 'Chăm lúa', hai: 'Sâu bệnh, thời tiết', gat: 'Gặt và bán', nha: 'Nhà cửa, làm ăn' };

const S = E.seasons, H = E.household, M = E.market, L = E.labor, A = E.assets, need = E.inputs.need;
const b = (x) => `<b>${x}</b>`;
const span = (id) => `${dayMonth(S[id].idealFrom)} đến ${dayMonth(S[id].idealTo)}`;
const which = (g) => g.state.crop?.season ?? openSeason(g.state) ?? 'xuan';
const sao = (g) => g.state.crop?.area ?? g.totalSao;
// "đạm 3,2 kg, lân 18 kg" cho một lần bón; mul là số sào.
const dose = (kind, mul = 1) => {
  const [n, p, k] = DOSES[kind];
  return [['đạm', need.n * n], ['lân', need.p * p], ['kali', need.k * k]].filter(([, v]) => v > 0).map(([t, v]) => `${t} ${num(v * mul)} kg`).join(', ');
};

export const LESSONS = {
  // ---------- Chuyện chung ----------
  mo_dau: {
    group: 'dau', title: 'Làm ruộng là thế nào', icon: 'rice',
    lines: (g) => [
      'Chào cháu, bác là Điền, làm ruộng ở làng này mấy chục năm rồi. Nhà cháu mới nhận ruộng, để bác chỉ cho từng khâu nhé?',
      `Nhà cháu có ${b(`${g.state.ownSao} sào`)}. Sào Bắc Bộ mình là 360 mét vuông. Mỗi năm cấy hai vụ: vụ xuân cấy sau Tết, gặt tháng 6; vụ mùa cấy cuối tháng 6, gặt độ tháng 10.`,
      'Một vụ lần lượt thế này: cày bừa, ngâm thóc giống gieo mạ, bón lót, rồi cấy. Cấy xong thì giữ nước, làm cỏ, bón thúc, thăm sâu bệnh. Lúa chín thì gặt, tuốt, phơi, rồi ăn hoặc bán.',
      'Các cụ dạy: "Nhất nước, nhì phân, tam cần, tứ giống". Nước quan trọng nhất, rồi tới phân bón, tới siêng thăm ruộng, sau cùng mới là giống.',
      `Chăm khá thì vụ xuân được chừng ${b('195 kg')} thóc tươi một sào, vụ mùa chừng ${b('160 kg')}. Bán tại ruộng khoảng ${b(`${num(M.fresh)} đồng`)} một cân.`,
      `Cháu có hai thứ để tính: tiền và ngày công. Mỗi tháng cháu làm được khoảng ${b(`${L.perMonth} ngày`)}. Tự làm thì tốn công, đi thuê thì tốn tiền. Thuê hết mọi việc thì tính cả năm thường lỗ.`,
      `Nhà bốn miệng ăn, mỗi tháng tiêu chừng ${b(vnd(H.yearTotalCheck / 12))}. Người nhà đi làm được ${vnd(H.spouseWage)} một tháng. Ngần ấy chưa đủ, phần thiếu trông vào ruộng và đi làm thuê.`,
      'Việc tới lúc phải làm sẽ hiện ngay dưới ruộng, bấm "Làm" là được. Bấm "Chạy" cho ngày trôi, có việc mới thì tự dừng.',
      'Việc nào cháu mở lần đầu, bác nói kỹ việc ấy. Quên thì bấm vào hình bác ở góc ruộng mà hỏi lại. Giờ mình vào vụ thôi!',
    ],
  },
  // ---------- Vào vụ ----------
  chon_giong: {
    group: 'vu', title: 'Chọn giống, chọn ruộng', icon: 'seed',
    lines: (g) => {
      const id = which(g), V = E.varieties.thom;
      return [
        `Đầu vụ phải chọn giống. Vụ xuân dài ngày, trời mát, lúa được nhiều: tối đa khoảng ${S.xuan.potential} kg một sào. Vụ mùa ngắn hơn, mưa bão nhiều, tối đa khoảng ${S.mua.potential} kg.`,
        `Giống thường thì dễ tính, ít bệnh. Giống thơm được giá hơn ${b(vnd(V.priceAdd))} một cân, nhưng kém sản lượng chừng ${Math.round((1 - V.yieldMul) * 100)}% và hay bị sâu bệnh hơn. Mới làm thì cứ giống thường cho chắc tay.`,
        'Ra đại lý nhớ mua giống có bao bì, nhãn mác rõ ràng, còn hạn. Trên bao có ghi thời gian ngâm ủ và lượng gieo, cứ theo đấy mà làm. Đừng lấy thóc thịt trong bồ ra gieo.',
        `Muốn làm nhiều thì thuê thêm ruộng, ${vnd(E.inputs.rent)} một sào mỗi vụ. Nhưng một người tự cấy trong nửa tháng chỉ nổi chừng ${b(`${Math.floor(15 / L.transplant)} sào`)}. Nhận quá sức là cấy trễ, lúa kém.`,
        `${id === 'xuan' ? 'Vụ xuân' : 'Vụ mùa'} này cấy đẹp nhất từ ${b(span(id))}. Mạ phải gieo trước đó ${S[id].seedlingDays} ngày, nên tính ngược lại mà làm.`,
      ];
    },
  },
  lam_dat: {
    group: 'vu', title: 'Làm đất', icon: 'plough',
    lines: (g) => [
      'Làm đất là để vùi gốc rạ, diệt cỏ, cho bùn nhuyễn thì rễ mạ mới bám được. Đất sống, đất cục là lúa chậm bén rễ ngay.',
      'Trước hết dọn bờ, phát cỏ, đắp lại chỗ rò. Cho nước vào xâm xấp rồi cày lật. Ngâm ít bữa cho rạ mục mới bừa lại.',
      'Vụ mùa gấp, gặt xong là cấy luôn, rạ chưa kịp mục sẽ sinh chua, lúa nghẹt rễ vàng lá. Nhiều nhà rắc thêm vôi hoặc chế phẩm cho rạ mau phân hủy.',
      'Bừa lần cuối phải cho thật phẳng. Ruộng chỗ cao thì cạn, mọc cỏ; chỗ trũng thì ngập, chết mạ. Phẳng mặt rồi thì giữ nước, làm cỏ đều dễ.',
      `Tự làm mất ${b(`${num(L.land)} công`)} một sào, ${sao(g)} sào là ${num(L.land * sao(g))} công. Thuê máy thì ${b(vnd(E.hire.landMachine))} một sào, một buổi là xong. Nhà ít người thì khâu này đáng thuê nhất.`,
    ],
  },
  gieo_ma: {
    group: 'vu', title: 'Ngâm ủ, gieo mạ', icon: 'seed',
    lines: (g) => {
      const id = which(g);
      return [
        'Mạ là cây lúa non, gieo dày một chỗ rồi mới nhổ ra cấy. Nếu cháu thuê máy cấy thì người ta mang mạ khay tới, khỏi phải gieo.',
        'Đầu tiên đãi thóc giống, vớt bỏ hạt lép nổi lên. Pha nước ba sôi hai lạnh, chừng 54 độ, ngâm cho sạch mầm bệnh và hạt mau thức.',
        `Ngâm tiếp bằng nước sạch, ${b('6 đến 8 tiếng')} thay nước một lần cho khỏi chua. Lúa lai vụ xuân ngâm khoảng 20 đến 24 tiếng, vụ mùa 12 đến 16 tiếng. Lúa thuần thường lâu hơn, cứ xem trên bao giống.`,
        `Hạt no nước thì vớt ra, đãi sạch, để ráo rồi ủ ấm. Lúa lai ủ 12 đến 16 tiếng, lúa thuần 24 đến 30 tiếng. Thỉnh thoảng thọc tay vào giữa thúng: khô thì vẩy nước ấm, nóng quá thì đảo ra.`,
        `Rễ dài bằng hạt thóc, mầm dài bằng ${b('một phần ba đến nửa hạt')} là đem gieo. Để mầm dài quá thì gieo dễ gãy.`,
        'Luống mạ phải phẳng, có rãnh thoát nước, lót phân chuồng hoai với lân. Rắc hạt cho đều tay, gieo dày quá là mạ yếu, còi.',
        id === 'xuan'
          ? 'Vụ xuân sợ nhất là rét. Trời dưới 15 độ thì đừng gieo, gieo rồi thì phủ nilon che gió, rắc tro bếp giữ ấm chân mạ. Trời hửng thì mở hai đầu cho thoáng.'
          : 'Vụ mùa sợ mưa rào với nắng gắt. Mới gieo thì che lưới kẻo mưa trôi hạt, rãnh luống phải thoát nước. Mạ mùa lớn nhanh, đừng để già quá mới cấy.',
        `Tiền giống khoảng ${vnd(E.inputs.seed)} một sào. Vụ này mạ ${b(`${S[id].seedlingDays} ngày`)} là cấy được. Gieo sớm rồi để mạ già thì cấy xuống đẻ nhánh kém.`,
      ];
    },
  },
  bon_lot: {
    group: 'vu', title: 'Bón lót, lần 1', icon: 'phosphate',
    lines: (g) => [
      'Phân có ba thứ chính. Đạm cho tốt lá, đẻ nhánh. Lân cho tốt rễ. Kali cho cứng cây, chắc hạt. Thiếu thứ nào thì lúa kém vì thứ ấy, thừa thứ kia cũng không bù được.',
      `Tính cả vụ, mỗi sào cần chừng đạm ${num(need.n)} kg, lân ${num(need.p)} kg, kali ${num(need.k)} kg, chia làm ${b('ba lần')} bón. Đây là mức trung bình, ruộng tốt thì bớt, ruộng xấu thì thêm.`,
      `Lần này là bón lót, trước khi cấy: ${b(dose('base'))} một sào. Ruộng ${sao(g)} sào của cháu thì là ${dose('base', sao(g))}.`,
      'Lân tan chậm, rễ non lại cần sớm, nên bón hết ngay từ đầu. Để lúa lớn mới bón lân thì phí tiền.',
      'Rắc phân xong thì bừa lượt cuối cho phân vùi vào bùn. Rắc nổi trên mặt, đạm bay hơi, gặp mưa là trôi ra mương.',
      'Có phân chuồng ủ hoai thì mỗi sào cho ba bốn tạ, đất tơi xốp lâu dài. Phân tươi thì đừng, nóng rễ với mang mầm bệnh. Trong game, nuôi được trâu thì mới có phân chuồng bón ruộng.',
    ],
  },
  cay: {
    group: 'vu', title: 'Cấy lúa', icon: 'bundle',
    lines: (g) => {
      const id = which(g), c = S[id];
      return [
        `Cấy đúng vụ là được một nửa rồi. Vụ này đẹp nhất từ ${b(span(id))}. Trễ một ngày mất chừng 1% thóc, vì lúa trỗ lệch vào lúc rét hoặc lúc mưa bão.`,
        `Mạ ${c.seedlingDays} ngày trở lên, tức ba bốn lá, là cấy được. Nhổ mạ nhẹ tay cho khỏi đứt rễ, rũ bớt bùn, nhổ hôm nào cấy hết hôm ấy.`,
        `Mỗi khóm lấy ${b('2 đến 3 dảnh')}, một mét vuông chừng ${b('40 đến 50 khóm')}. Cấy thẳng hàng để có lối mà làm cỏ, và cho nắng gió lọt xuống gốc.`,
        'Nhớ cấy nông tay, độ vài phân thôi. Cấy sâu thì cây ngoi mãi mới lên, đẻ nhánh muộn. Cấy dày quá lại rậm rạp, dễ sâu bệnh.',
        id === 'xuan'
          ? 'Trời rét dưới 15 độ thì khoan hãy cấy, đợi hửng nắng. Cấy lúc rét đậm là mạ chết, phải dặm lại rất mệt.'
          : 'Mùa này nắng to, nên cấy buổi chiều mát cho mạ khỏi héo. Ruộng để nước xâm xấp, đừng để nước nóng ngập cả ngọn.',
        `Tự cấy hết ${b(`${num(L.transplant)} công`)} một sào. Thuê người ${vnd(E.hire.transplantHand)} một sào, đắt nhất vì mùa cấy ai cũng cần. Thuê máy ${vnd(E.hire.transplantMachine)}, gồm cả mạ.`,
        'Cấy xong để ý mấy hôm đầu, chỗ nào mất khóm thì lấy mạ thừa dặm vào cho đều ruộng.',
      ];
    },
  },
  // ---------- Chăm lúa ----------
  sau_cay: {
    group: 'cham', title: 'Lúa lớn lên thế nào', icon: 'young',
    lines: (g) => {
      const c = g.state.crop, id = which(g);
      return [
        `Cấy xong rồi đấy! Từ giờ tới lúc gặt khoảng ${b(`${S[id].duration} ngày`)}${c?.transplantDay ? `, tức là độ ${dayMonth(c.transplantDay + S[id].duration)}` : ''}. Bác kể qua cây lúa lớn lên ra sao để cháu biết đường chăm.`,
        'Tuần đầu cây bén rễ, lá hơi vàng là thường. Khi ra lá xanh mới là đã hồi.',
        'Tiếp là đẻ nhánh: một khóm vài dảnh thành cả chục dảnh. Lúc này cần nước nông, sạch cỏ và có đạm.',
        'Đủ nhánh rồi thì cây vươn cao, làm đòng, tức là bông lúa tượng hình trong bẹ lá. Rồi trỗ bông, phơi màu. Đoạn này quyết định được nhiều hay ít hạt.',
        'Sau trỗ là vào chắc: hạt ngậm sữa, rồi đặc như sáp, rồi vàng. Chừng một tháng từ lúc trỗ thì gặt.',
        'Chăm lúa cốt ở siêng thăm đồng. Vài ngày ra ruộng một lần, vạch gốc xem nước, xem cỏ, xem sâu. Trong game cháu bấm vào ruộng là thấy đủ ba thứ ấy, kèm số phân đã bón.',
      ];
    },
  },
  nuoc_dau: {
    group: 'cham', title: 'Nước lúc mới cấy, đẻ nhánh', icon: 'water',
    lines: () => [
      `Mới cấy thì giữ nước nông, chừng ${b('3 phân')}. Nước che chân cho mạ khỏi mất sức, lại lấp cho cỏ khó mọc.`,
      'Đừng cho ngập sâu. Ngập quá ngọn thì mạ thối, mà cũng không đẻ nhánh được. Có ốc bươu vàng thì nước sâu là ốc bò khắp ruộng.',
      'Lúc đẻ nhánh cũng không cần ngập suốt. Cho nước vào, để rút vài ngày rồi lại cho vào. Vừa đỡ tốn nước vừa cho rễ ăn sâu.',
      'Nước mương về theo lịch của hợp tác xã, hôm có hôm không. Mùa khô hay thiếu. Nhà có máy bơm thì chủ động hơn.',
      'Nhớ xem bờ. Hang cua, hang chuột rò một đêm là cạn ruộng, trôi luôn cả phân vừa bón.',
    ],
  },
  lam_co: {
    group: 'cham', title: 'Làm cỏ, sục bùn', icon: 'weeder',
    lines: (g) => [
      'Cỏ tranh phân, tranh nắng của lúa. Hại nhất là từ lúc cấy tới khi lúa khép tán. Lúa kín hàng rồi thì cỏ tự thua.',
      `Nên làm hai lượt. Lượt đầu khi lúa đã bén rễ, độ nửa tháng sau cấy. Lượt sau cách chừng nửa tháng nữa. Cỏ phủ quá ${b('35%')} ruộng là để muộn rồi.`,
      'Dùng cào cỏ đẩy dọc hàng, vừa nhổ cỏ vừa sục cho bùn thoáng khí, rễ lúa khỏe. Cỏ lồng vực trông giống lúa lắm, nhìn kỹ gốc bẹ lá mà nhổ.',
      'Làm cỏ xong bón thúc luôn là khéo nhất: phân vùi vào bùn, mà cỏ không ăn tranh được.',
      `Mỗi lượt tốn ${num(L.weed)} công một sào, ${sao(g)} sào là ${num(L.weed * sao(g))} công. Giữ được lớp nước nông thì cỏ mọc chậm hơn hẳn ruộng cạn.`,
    ],
  },
  bon_thuc: {
    group: 'cham', title: 'Bón thúc đẻ nhánh, lần 2', icon: 'urea',
    lines: (g) => [
      'Lúa hồi xanh, ra lá mới và chớm đẻ nhánh là tới lúc bón thúc. Bón sớm thì nhánh ra sớm, nhánh nào cũng thành bông. Bón muộn chỉ ra nhánh vô ích.',
      `Lần này mỗi sào ${b(dose('top'))}. Cả ruộng ${sao(g)} sào là ${dose('top', sao(g))}. Không bón lân nữa.`,
      'Trước khi bón để nước xâm xấp, rắc thật đều tay, rồi giữ nước mấy hôm. Ruộng đầy nước thì phân loãng, ruộng khô thì đạm bay.',
      'Đừng bón lúc lá còn ướt sương, đạm dính vào cháy lá. Trời sắp mưa to cũng đừng, trôi hết ra mương.',
      'Muốn biết thiếu hay đủ thì nhìn lá. Vàng nhạt là thiếu đạm. Xanh đậm, lá rủ, mềm oặt là thừa rồi. Thừa đạm thì sâu bệnh kéo đến, gió to là đổ.',
    ],
  },
  phoi_ruong: {
    group: 'cham', title: 'Rút nước phơi ruộng', icon: 'water',
    lines: () => [
      'Giờ lúa đẻ nhánh đủ rồi, cháu tháo nước ra. Nghe lạ, nhưng đây là bước nhiều người mới làm hay bỏ qua.',
      'Đẻ mãi thì nhánh sau bé, không ra bông, chỉ ăn tranh phân. Rút nước là để hãm nhánh vô ích lại.',
      `Phơi độ ${b('5 đến 7 ngày')}, tới khi mặt ruộng nứt chân chim, đi không lún. Rễ phải đâm sâu tìm nước, gốc cứng lên, sau này gặp bão đỡ đổ.`,
      `Trong game cháu để mức "Ẩm" hoặc "Cạn" cho đủ ${b('5 ngày')}. Được vậy thì gặp bão lúa đổ ít hơn chừng 30%.`,
      'Ruộng cát hay thiếu nước thì phơi nhẹ thôi. Hễ lúa bắt đầu làm đòng là phải cho nước vào lại ngay, đừng để khô lúc ấy.',
    ],
  },
  nuoc_dong: {
    group: 'cham', title: 'Nước lúc làm đòng, trỗ bông', icon: 'water',
    lines: () => [
      `Từ lúc làm đòng tới khi trỗ xong là lúc lúa khát nhất. Giữ ruộng chừng ${b('5 phân')} nước, đừng để cạn khô.`,
      'Thiếu nước lúc này thì đòng nghẹn, trỗ không thoát, hạt lép trắng bông. Hỏng là không cứu lại được, bón thêm phân cũng vô ích.',
      'Trong game, thiếu nước lúc làm đòng hại gấp đôi lúc thường, lúc trỗ hại gấp ba. Mương cạn mấy ngày liền thì nên tính chuyện mua máy bơm.',
      'Trỗ xong, hạt ngậm sữa thì bớt dần, giữ nông thôi cho tới khi hạt vào sáp.',
    ],
  },
  bon_dong: {
    group: 'cham', title: 'Bón đón đòng, lần 3', icon: 'potash',
    lines: (g) => [
      'Lần bón cuối gọi là đón đòng. Lúa đứng cái, lá chuyển hơi vàng, bóc dảnh cái ra thấy đòng non nhú trắng là đúng lúc.',
      `Mỗi sào ${b(dose('panicle'))}. Cả ruộng ${sao(g)} sào là ${dose('panicle', sao(g))}. Lần này kali là chính.`,
      'Kali kéo bột đường về hạt: hạt mẩy, sáng vỏ, cây cứng. Ngày xưa các cụ rắc tro bếp cũng là vì thế.',
      'Đạm thì tùy ruộng. Lá còn xanh đậm thì bớt hoặc bỏ hẳn. Ruộng đang có đạo ôn thì tuyệt đối ngừng đạm, bón vào là bệnh bùng lên.',
      'Lúa trỗ rồi thì thôi, đừng bón nữa. Bón muộn lúa chín chậm, tốt lá mà lép hạt. Trong game bón trễ thì cây cũng chỉ hút được hơn nửa.',
    ],
  },
  tro_bong: {
    group: 'cham', title: 'Lúa trỗ bông', icon: 'rice',
    lines: () => [
      'Lúa trỗ rồi kìa! Bông ra khỏi bẹ, mỗi hạt hé vỏ, thò nhị trắng li ti, gọi là phơi màu. Thường phơi vào buổi sáng, trời nắng nhẹ là đẹp nhất.',
      'Mấy ngày này đừng lội ruộng nhiều, đừng phun xịt buổi sáng kẻo hỏng phấn. Cần phun thì đợi chiều mát.',
      'Rét muộn hay mưa dầm đúng lúc trỗ là lép nhiều. Vì thế bác mới giục cấy đúng vụ, để lúa trỗ vào lúc trời đẹp.',
      'Giờ chỉ giữ đủ nước, và vạch gốc tìm rầy. Từ đây tới lúc gặt chừng một tháng nữa.',
    ],
  },
  rut_nuoc: {
    group: 'cham', title: 'Rút nước trước gặt', icon: 'water',
    lines: () => [
      `Hạt vào sáp, đầu bông đã cúi. Trước gặt độ ${b('7 đến 10 ngày')} thì tháo cạn nước.`,
      'Ruộng khô thì lúa chín đều, chân ruộng cứng, máy gặt vào không lún, bó lúa không dính bùn.',
      'Nhưng đừng tháo sớm quá. Hạt còn sữa mà ruộng đã khô thì hạt lửng, xay ra gạo gãy nhiều.',
    ],
  },
  // ---------- Sâu bệnh, thời tiết ----------
  sau_benh: {
    group: 'hai', title: 'Sâu bệnh và cách phun', icon: 'sprayer',
    lines: () => [
      'Thấy sâu đừng vội phun. Ruộng nào chẳng có ít sâu, có nhện, có bọ rùa ăn giúp. Đông quá ngưỡng mới phải phun; phun bừa là chết cả con có ích.',
      'Mới cấy thì lo ốc bươu vàng cắn mạ. Nhặt ốc, bắt ổ trứng hồng trên bờ, cắm cọc cho ốc leo lên đẻ mà gom, chắn lưới chỗ nước vào. Giữ nước nông thì ốc khó đi.',
      `Sâu cuốn lá nhả tơ cuộn dọc lá, ăn để lại vệt trắng. Trên ${b('20 con')} một mét vuông mới cần phun, phun lúc sâu còn nhỏ.`,
      'Đạo ôn là vết hình thoi, giữa xám, viền nâu. Hay phát khi trời âm u, mưa phùn, ruộng thừa đạm. Gặp thì ngừng đạm ngay, giữ đủ nước, rồi phun sớm. Nặng thì 5 đến 7 ngày sau phun lại.',
      'Rầy nâu bám dưới gốc hút nhựa, lúa khô từng chòm gọi là cháy rầy. Phải vạch gốc mới thấy. Lúc đẻ nhánh chừng 2 đến 3 con một dảnh, lúc trỗ 5 đến 6 con là phải trừ.',
      `Phun thì theo ${b('bốn đúng')}: đúng thuốc, đúng lúc, đúng liều ghi trên nhãn, đúng cách. Giữ ruộng 3 đến 5 phân nước, phun chiều mát, đi xuôi gió.`,
      'Mặc áo dài tay, khẩu trang, găng, kính. Vỏ chai gom vào bể chứa ngoài đồng, đừng vứt xuống mương. Gần ngày gặt phải đủ số ngày cách ly ghi trên nhãn.',
      `Trong game cháu phải nhìn lá, nhìn gốc rồi tự đoán bệnh. Đoán sai là mất ${vnd(E.inputs.spray)} một sào mà sâu vẫn còn; có lần chẳng cần phun gì. Đoán đúng và phun lúc mới chớm thì dứt điểm, để lan rộng rồi thì nó còn mọc lại.`,
    ],
  },
  bao: {
    group: 'hai', title: 'Khi có bão', icon: 'water',
    lines: (g) => {
      const c = g.state.crop, ripe = c?.phase === 'growing' && growth(c, g.state.day) >= 0.85;
      return [
        'Đài báo có bão, còn chừng ba ngày nữa. Vùng mình hay dính từ tháng 7 tới giữa tháng 10, đúng lúc lúa mùa.',
        'Việc đầu tiên là tháo bớt nước, khơi rãnh, dọn cửa cống. Mưa to mà ruộng sẵn đầy thì úng ngay.',
        ripe ? `Lúa cháu chín gần được rồi. Các cụ bảo "${b('xanh nhà hơn già đồng')}": gặt non mất ít thóc còn hơn để bão quật đổ. Nhưng bão yếu thì gặt non lại thiệt, cháu tự cân nhắc.`
          : 'Lúa chín được tám chín phần thì gặt luôn. Các cụ bảo "xanh nhà hơn già đồng". Lúa còn non thì đành giữ, gặt về cũng không có hạt.',
        'Bão tan thì tháo nước ngay. Lúa đổ thì dựng lên, buộc ba bốn khóm vào nhau, đừng để bông ngâm nước mà mọc mầm. Ruộng phơi đủ và không thừa đạm thì đỡ đổ hơn nhiều.',
      ];
    },
  },
  // ---------- Gặt và bán ----------
  gat: {
    group: 'gat', title: 'Gặt lúa', icon: 'sickle',
    lines: (g) => [
      `Nhìn cả ruộng thấy ${b('85 đến 90%')} số hạt vàng là gặt được. Đừng đợi vàng hết: hạt rụng, chuột phá, gặp mưa lại nảy mầm trên bông.`,
      'Chọn ngày nắng ráo, đợi tan sương hãy gặt. Lúa ướt thì khó tuốt, thóc đánh đống là bốc nóng ngay.',
      `Tự gặt, tuốt mất ${num(L.harvest)} công một sào, ${sao(g)} sào là ${num(L.harvest * sao(g))} công. Thuê máy ${b(vnd(E.hire.harvestMachine))} một sào, vừa gặt vừa tuốt, một buổi xong. Máy rơi vãi nhiều hơn tay một chút.`,
      'Gặt tay thì cắt để lại gốc rạ, bó lại, gánh về tuốt trong ngày. Đừng để lúa bó qua đêm ngoài ruộng.',
      'Rơm đừng đốt, khói cả làng mà hại đất. Cuốn về cho trâu bò, ủ phân, trồng nấm, hoặc cày vùi lại ruộng.',
    ],
  },
  phoi_ban: {
    group: 'gat', title: 'Phơi, trữ và bán thóc', icon: 'sack',
    lines: () => {
      const eat = riceNeedKg() / M.millingYield;
      return [
        `Thóc mới gặt còn ẩm, 20 đến 25% là nước. Phải bán hoặc phơi ngay trong ${b('một ngày')}. Để đống là nóng, ố vàng, mọc mầm, lái buôn ép giá.`,
        `Bán tươi tại ruộng khoảng ${num(M.fresh)} đồng một cân, được tiền ngay, đỡ công. Phơi khô bán khoảng ${num(M.dry)} đồng, nhưng 100 cân tươi chỉ còn ${Math.round(M.dryingYield * 100)} cân khô.`,
        `Phơi thì trải mỏng vài phân, dùng cào đảo luôn tay, chiều gom lại che kín. Chừng ${b('ba nắng')} là được. Cắn hạt thóc thấy giòn, kêu đanh là khô. Nắng gắt quá mà phơi dày hay không đảo thì gạo gãy.`,
        'Cất vài tháng thì độ ẩm 14 đến 15% là được, cất lâu hơn phải khô xuống 13%. Kê bao cách đất, cách tường, coi chừng mọt với chuột.',
        `Nhà bốn người ăn hết chừng ${b(kg(eat))} thóc khô mỗi tháng. Cứ để dành đủ ăn tới vụ sau đã, rẻ hơn đong gạo ngoài chợ. Thừa hẵng bán.`,
        `Đầu mùa gặt ai cũng bán nên giá thấp. Trữ chừng ba tháng giá lên khoảng ${Math.round(M.offSeasonRise * 100)}%, nhưng kho cũng hao mỗi tháng 1%. Đang cần tiền thì cứ bán, đừng đi vay để giữ thóc.`,
        `Xay ra bán gạo thì được khoảng ${num(M.rice)} đồng một cân, 100 cân thóc khô được ${Math.round(M.millingYield * 100)} cân gạo, còn thêm cám. Có điều khách quen ít, mỗi tháng chỉ mua chừng ${M.riceDemandStart} cân, bán đều mới đông dần.`,
      ];
    },
  },
  xem_so: {
    group: 'gat', title: 'Tính sổ cuối vụ', icon: 'bag',
    lines: () => [
      'Gặt xong phải ngồi tính sổ. Làm ruộng mà không ghi chép thì lãi lỗ chẳng biết vì đâu.',
      'Nhìn dòng "Mỗi sào được" trước, rồi xem phần "Mất thóc vì". Vạch nào dài nhất thì vụ sau sửa chỗ ấy trước, đừng sửa lung tung.',
      `"Lãi mỗi ngày công" là tiền công cháu tự trả cho mình. Đem so với ${vnd(H.oddJobWage)} đi làm thuê một ngày là biết có đáng tự làm không.`,
      'Nhớ là "tiền thóc" tính theo giá hôm gặt. Thóc còn trong kho thì chưa phải tiền mặt đâu.',
    ],
  },
  // ---------- Nhà cửa, làm ăn ----------
  nha_cua: {
    group: 'nha', title: 'Chi tiêu và vay nợ', icon: 'bowl',
    lines: () => [
      `Một năm nhà cháu tiêu chừng ${b(vnd(H.yearTotalCheck))}. Ăn uống ${vnd(H.food * 12)}, hai đứa đi học ${vnd(H.education)}, còn lại là điện nước, xăng xe, ốm đau, cưới hỏi, Tết.`,
      'Tiền không ra đều đâu. Tháng 8, tháng 9 và tháng 1 đóng học, rồi tới Tết, cuối năm lắm đám cưới. Bán thóc xong phải để dành cho mấy tháng ấy.',
      'Túng thì sống tằn tiện một dạo, bớt được 15%. Nhưng kham khổ mãi thì cả nhà mệt mỏi, cháu cũng làm được ít ngày công hơn.',
      `Lúc rảnh đi làm thuê, ${vnd(H.oddJobWage)} một ngày. Cả năm quanh đây có chừng 40 ngày việc, nhiều nhất là mùa cấy, mùa gặt. Xong việc nhà thì mới đi.`,
      `Thiếu thì vay được, lãi ${Math.round(E.loan.rateYear * 100)}% một năm. Cuối mỗi vụ phải trả một phần tư số nợ đầu vụ. ${b('Hai vụ liền không trả được là mất ruộng')}, nên vay thì vay để làm, đừng vay để ăn.`,
    ],
  },
  mua_sam: {
    group: 'nha', title: 'Mua đồ, mua máy', icon: 'hoe',
    lines: () => [
      'Ham mua máy là nhiều nhà ôm nợ lắm. Trước khi mua hãy xem dòng "Hoàn vốn", tức là mấy năm thì món ấy kiếm lại đủ tiền.',
      `Ít ruộng thì sắm đồ nhỏ: cuốc liềm tốt ${vnd(A.good_tools.price)} cho đỡ công, bình phun ${vnd(A.sprayer.price)} để trừ sâu cho dứt.`,
      `Hay bị cạn mương thì mua máy bơm, ${vnd(A.pump.price)}. Làm nhiều thóc thì mới cần sân gạch, nhà kho.`,
      `Máy cày tay cũ ${vnd(A.tractor.price)} là món đáng nhất khi đã có vốn: cày ruộng nhà, rồi cày thuê cho làng, mỗi vụ chừng ${A.tractor.customers} sào.`,
      `Máy cấy, máy gặt tiền trăm triệu. Từ ${E.assetRules.supportMinSao} sào trở lên thì được hỗ trợ ${Math.round(E.assetRules.supportShare * 100)}%, nhưng chỉ có lãi khi đủ khách thuê. Lại còn tiền sửa, mỗi năm hơn 5% giá máy.`,
    ],
  },
  muc_tieu: {
    group: 'nha', title: 'Sống được bằng ruộng', icon: 'granary',
    lines: () => [
      'Năm sào thì chỉ thêm thắt thôi, chứ không nuôi nổi nhà bốn người. Bác nói thật để cháu liệu mà tính.',
      `Muốn sống hẳn bằng nghề thì ruộng với máy phải lãi ${b(vnd(H.yearTotalCheck))} một năm. Cái vạch trong sổ là để đo chỗ đó.`,
      'Đi từng bước: vài vụ đầu tự cấy, tự chăm cho quen tay. Có dư thì sắm máy cày nhỏ làm dịch vụ. Rồi mới thuê thêm ruộng, mỗi vụ một ít.',
      'Chừng bốn năm chục sào là vừa một nhà có máy. Nhiều hơn phải thuê người chăm, tiền công lại ăn hết lãi. Nhà nào khéo cũng phải độ tám chín năm mới tới.',
    ],
  },
  nong_nhan: {
    group: 'nha', title: 'Lúc nông nhàn', icon: 'yoke',
    lines: () => [
      'Giờ ruộng nghỉ. Ngày xưa gọi là lúc nông nhàn, nhưng người làm ăn thì chẳng nhàn.',
      'Nên cày lật đất sớm, phơi ải cho đất khô nỏ, chết mầm sâu bệnh. Các cụ có câu "một hòn đất nỏ bằng một giỏ phân".',
      'Ngoài đời nhiều nhà trồng thêm vụ đông: ngô, khoai tây, rau. Trong game chưa có, nên cháu cứ đi làm thuê, bán thóc trữ, tu sửa đồ đạc.',
      'Xem lại sổ vụ vừa rồi, tính trước tiền giống, tiền phân cho vụ sau. Rồi bấm "Nhanh" mà chờ tới ngày.',
    ],
  },
};

// Bài hợp với bảng người chơi vừa mở; null nếu không có gì để dạy.
export function lessonForSheet(name, g) {
  const s = g.state, c = s.crop;
  const st = c?.phase === 'growing' ? stageAt(growth(c, s.day)).sprite : 0;
  switch (name) {
    case 'start': return c ? null : 'chon_giong';
    case 'land': return c?.phase === 'land' ? 'lam_dat' : null;
    case 'nursery': return c && !st ? 'gieo_ma' : null;
    case 'transplant': return c?.phase === 'transplant' ? 'cay' : null;
    case 'fertilize': {
      if (!c || c.phase === 'land') return null;
      const f = growth(c, s.day);
      return !st || f < 0.12 ? 'bon_lot' : f < 0.4 ? 'bon_thuc' : 'bon_dong';
    }
    case 'water': return !st ? null : st <= 3 ? 'nuoc_dau' : st === 4 ? 'phoi_ruong' : st <= 9 ? 'nuoc_dong' : 'rut_nuoc';
    case 'weed': return st ? 'lam_co' : null;
    case 'spray': return st ? 'sau_benh' : null;
    case 'harvest': return st ? 'gat' : null;
    case 'stock': return 'phoi_ban';
    case 'report': return 'xem_so';
    case 'home': return 'nha_cua';
    case 'shop': return 'mua_sam';
    case 'book': return 'muc_tieu';
    default: return null;
  }
}

// Bài tự nói khi tới ngày, không cần mở bảng nào.
export function lessonForDay(g) {
  const s = g.state, c = s.crop;
  if (s.storm) return 'bao';
  if (c?.phase === 'growing') {
    const st = stageAt(growth(c, s.day)).sprite;
    if (st <= 2) return 'sau_cay';
    if (st === 7 || st === 8) return 'tro_bong';
  }
  if (!c && s.seasons.at(-1)?.season === 'mua' && s.stock.fresh < 1) return 'nong_nhan';
  return null;
}

// Những bài đáng nghe lúc này, theo danh sách việc đang chờ.
export function lessonsNow(g) {
  const ids = [lessonForDay(g), ...advice(g).map((a) => lessonForSheet(a.action, g))].filter(Boolean);
  return [...new Set(ids)];
}
