// Tình huống bựa và danh hiệu. Không phụ thuộc trình duyệt; thay đổi ván chơi qua Game.
// Câu thoại viết dạng [người nói, câu]. Kế hoạch: docs/tinh_huong_va_co_che_phu.md
import { E, fixed, monthOf, rand, yearOf } from '../sim/core.js';
import { growth } from '../sim/season.js';
import { num, vnd } from '../ui/format.js';

const GAP = 15, PER_CROP = 2, NO_REPEAT = 720;

// Số ngẫu nhiên riêng, để chuyện bựa không làm đổi thời tiết, sâu bệnh của ván.
export const fun = (g) => (g.state.fun ??= { rng: (g.state.rng ^ 0x5bd1e995) | 0, last: -99, seen: {}, no: 0, n: 0, dep: null, owed: false, titles: [], diary: [] });
const working = (g, ...tasks) => g.state.orders.some((o) => o.method === 'self' && tasks.includes(o.task) && o.left < g.state.crop.area - 0.5);
const frac = (g) => (g.state.crop?.phase === 'growing' ? growth(g.state.crop, g.state.day) : -1);
const toppedUp = (c) => c.log.some((x) => x.task === 'fertilize' && x.phase === 'growing');
export const note = (g, text) => { const f = fun(g); f.diary = [...f.diary, { no: g.state.cropNo, text }].slice(-40); };
export const mood = (g, x) => { g.state.morale = Math.max(0, Math.min(100, g.state.morale + x)); };

// Vừa có cảnh buồn thì mười ngày tới không đùa.
export const quiet = (g) => { fun(g).hush = g.state.day + 10; };
const spend = (g, x) => { g.state.laborLeft = Math.max(0, g.state.laborLeft - x); };
const idle = (g) => !g.state.orders.length && !g.state.storm;
const lastCrop = (g) => g.state.seasons.at(-1);
const PROJECTS = [
  ['nuôi dế', 'Dế nó ăn cỏ, mình bán dế. Cỏ thì miễn phí!', 'Dế trốn hết rồi anh. Đêm nào cả xóm cũng nghe thấy tiền nhà mình kêu.'],
  ['nuôi ốc nhồi', 'Ốc nhồi nhà hàng người ta tranh nhau mua!', 'Ốc leo qua lưới đi mất. Đi chậm thế mà em vẫn không đuổi kịp.'],
  ['cho thuê võng ngắm lúa', 'Khách phố về, nằm võng, ngắm lúa, trả tiền!', 'Có mỗi ông Bảy ra nằm. Ông ấy ngủ tới chiều, không trả tiền.'],
  ['bán gió đồng quê đóng chai', 'Chai thì nhặt, gió thì trời cho, lãi tuyệt đối!', 'Khách mở ra bảo chai rỗng. Em giải thích mãi.'],
];
const THINGS = [['cái loa của thôn', 'loa'], ['máy bơm nhà ông Bảy', 'ong_bay'], ['cái quạt nhà bà Tám', 'ba_tam']];

const fakePrice = (g) => Math.max(50000, Math.round((g.state.crop.area * E.inputs.need.n * 0.4 * E.inputs.price.n) / 2 / 1000) * 1000);
const manure = (g) => Math.round(Math.min(1, 5 / g.state.crop.area) * 10) / 10;

// p: khả năng xảy ra mỗi ngày khi đủ điều kiện. free: không tính vào giới hạn mỗi vụ.
export const EVENTS = {
  mat_dep: {
    title: 'Mất một chiếc dép', p: 0.6, when: (g) => working(g, 'transplant') && fun(g).dep === null,
    lines: () => [
      ['lam', 'Bác ơi, chân cháu lên rồi mà dép cháu không lên.'],
      ['dien', 'Ai bảo cháu đi dép xuống ruộng?'],
      ['lam', 'Ở công ty cháu đi dép quen rồi ạ.'],
    ],
    choices: [
      { label: 'Moi bùn tìm bằng được', cost: 'mất nửa ngày công',
        act: (g) => {
          g.state.laborLeft = Math.max(0, g.state.laborLeft - 0.5);
          note(g, 'Mất nửa ngày moi bùn tìm một chiếc dép');
          return [['lam', 'Đây rồi! …Ơ, đây không phải dép cháu.'], ['dien', 'Dép ông Bảy đấy. Ông ấy tìm từ vụ mùa năm kia.']];
        } },
      { label: 'Thôi, để lại cho ruộng', cost: 'đi chân đất về',
        act: (g) => { fun(g).dep = g.state.cropNo; note(g, 'Mất 1 chiếc dép dưới ruộng'); return [['dien', 'Được. Coi như bón lót.'], ['dep', '…']]; } },
    ],
  },
  dep_ve: {
    title: 'Vật thể lạ trong bùn', p: 1, free: true,
    when: (g) => { const c = g.state.crop, d = fun(g).dep; return d !== null && d >= 0 && c && c.no > d && c.landDone > 0 && c.phase !== 'growing'; },
    lines: () => [
      ['dien', 'Cháu ra đây mà xem, bừa trúng cái gì này.'],
      ['dep', '…'],
      ['lam', 'Dép cháu! Nó còn nguyên!'],
      ['dien', 'Nằm bùn cả vụ mà vẫn tốt. Hơn khối giống lúa.'],
    ],
    done: (g) => { fun(g).dep = -1; mood(g, 3); note(g, 'Tìm lại được chiếc dép mất vụ trước'); award(g, 'doan_tu'); },
  },
  dia: {
    title: 'Kết nối không mong muốn', p: 0.6, when: (g) => working(g, 'transplant', 'weed'),
    lines: () => [
      ['lam', 'Bác ơi! Có con gì nó kết nối vào chân cháu!'],
      ['dien', 'Đỉa đấy.'],
      ['dia', '…'],
      ['lam', 'Ngắt kết nối kiểu gì ạ?'],
    ],
    choices: [
      { label: 'Giả vờ bình tĩnh', cost: 'run bên trong',
        act: (g) => {
          award(g, 'dia'); note(g, 'Bị đỉa bám, giả vờ bình tĩnh');
          return [['bin', 'Bố đứng yên, con gỡ cho. Ổi này bố cầm hộ con.'], ['dien', 'Gỡ nhẹ từ miệng nó, rửa sạch là xong. Mặt cháu trắng hơn gạo rồi kìa.']];
        } },
      { label: 'Chạy lên bờ', cost: 'cả cánh đồng nhìn',
        act: (g) => {
          award(g, 'dia'); note(g, 'Bị đỉa bám, hét cả cánh đồng nghe');
          return [['ong_bay', 'Nhà Lâm trúng số à mà hò to thế?'], ['bin', 'Không ạ, bố cháu gặp đỉa.'], ['dien', 'Lần sau đi ủng vào. Gỡ nhẹ từ miệng nó, rửa sạch là xong.']];
        } },
    ],
  },
  trau: {
    title: 'Con trâu nhà ông Bảy', p: 0.15, when: (g) => frac(g) > 0.12 && frac(g) < 0.24 && !toppedUp(g.state.crop) && !g.state.orders.some((o) => o.task === 'fertilize'),
    lines: () => [
      ['bin', 'Bố ơi, có con trâu đứng giữa ruộng mình.'],
      ['trau', '(nhai)'],
      ['lam', 'Này! Đi ra! …Nó đang nhìn thẳng vào mắt bố.'],
      ['ong_bay', 'Ấy chết, nó gặm mất mấy khóm rồi. Để bác đền.'],
    ],
    choices: [
      { label: 'Nhận đền', cost: '+200k, ông Bảy hơi buồn',
        act: (g) => { g.earn('gift', 200000); note(g, 'Bắt đền con trâu 200k'); return [['ong_bay', 'Đây, hai trăm. Con này tối nhịn cỏ nhé.'], ['trau', '(vẫn nhai)']]; } },
      { label: 'Trâu mà bác, có sao đâu', cost: 'không lấy tiền',
        act: (g) => {
          const x = manure(g);
          g.addManure(x);
          award(g, 'trau'); note(g, 'Bỏ qua cho con trâu ông Bảy');
          return [['ong_bay', 'Quý hóa quá! Mai bác chở sang cho xe phân chuồng hoai.'], ['dien', `Xe phân ấy thay được ${num(x)} kg đạm một sào. Lần bón tới nhớ bớt đi.`], ['trau', '(nhìn biết ơn, hoặc không)']];
        } },
    ],
  },
  ga: {
    title: 'Đàn gà và sân thóc', p: 0.7, when: (g) => g.state.drying.some((l) => l.kg > 30),
    lines: () => [
      ['bin', 'Bố ơi, gà nhà bà Tám sang chơi.'],
      ['ga', 'Cục… cục…'],
      ['lam', 'Chơi gì, nó đang ăn thóc của mình!'],
    ],
    choices: [{ label: 'Đuổi gà!', cost: 'chạm vào gà để đuổi', play: 'ga',
      act: (g, eaten) => {
        const total = g.state.drying.reduce((a, l) => a + l.kg, 0), kg = Math.min(eaten, total * 0.05);
        for (const l of g.state.drying) l.kg -= kg * (l.kg / total);
        note(g, kg < 1 ? 'Giữ sân thóc không mất hạt nào trước đàn gà' : `Gà ăn mất ${num(kg)} kg thóc phơi`);
        return kg < 1 ? [['ga', '(bỏ đi trong danh dự)'], ['dien', 'Khá! Có tố chất.']] : [['dien', `Mất ${num(kg)} cân thóc. Thôi, coi như cho bà Tám.`], ['ga', '(no, không chạy nổi)']];
      } }],
  },
  tivi: {
    title: 'Bà Tám nhờ sửa tivi', p: 0.03, when: (g) => g.state.cropNo > 0 && !g.state.orders.length && !g.state.storm,
    lines: () => [
      ['ba_tam', 'Lâm ơi, cháu học máy tính thì sửa hộ bà cái tivi.'],
      ['lam', 'Dạ cháu viết phần mềm, chứ không…'],
      ['ba_tam', 'Thì cái tivi nó cũng có phần mềm đấy thôi.'],
      ['lam', 'Bà ơi… nó chưa cắm điện.'],
    ],
    choices: [
      { label: 'Cắm điện rồi về', cost: 'một phút',
        act: (g) => { mood(g, 2); note(g, 'Sửa tivi cho bà Tám bằng cách cắm điện'); return [['ba_tam', 'Đấy! Bà bảo rồi, phải người có học mới biết.'], ['lam', 'Cháu xin bà chục trứng ạ.']]; } },
      { label: 'Ngồi "sửa" một lúc cho có vẻ khó', cost: 'mất một phần tư ngày công',
        act: (g) => {
          g.state.laborLeft = Math.max(0, g.state.laborLeft - 0.25); mood(g, 4);
          note(g, 'Ngồi diễn cảnh sửa tivi, được cả con gà');
          return [['ba_tam', 'Vất vả quá! Bà cho con gà này, đừng ngại.'], ['ga', '…'], ['bin', 'Con thấy bố chỉ cắm điện thôi mà?']];
        } },
    ],
  },
  dam_gia: {
    title: 'Đạm rẻ một nửa', p: 0.15, when: (g) => frac(g) > 0.06 && frac(g) < 0.24 && !toppedUp(g.state.crop) && !g.state.orders.some((o) => o.task === 'fertilize'),
    lines: (g) => [
      ['lam', `Bác xem này, "đạm công nghệ mới", có ${vnd(fakePrice(g))}, rẻ bằng nửa ngoài đại lý.`],
      ['lam', 'Năm sao, một nghìn lượt khen.'],
      ['dien', 'Một nghìn người khen mà bao không có tên nhà máy à?'],
    ],
    choices: [
      { label: 'Cứ mua thử', cost: (g) => `mất ${vnd(fakePrice(g))}`,
        act: (g) => {
          const x = fakePrice(g);
          if (!g.pay('fertilizer', x, true)) return [['dien', 'Hết tiền thì thôi, coi như trời thương.']];
          note(g, `Mua ${vnd(x)} "đạm công nghệ mới", nhận về đất`);
          return [['lam', 'Hàng về rồi! …Sao nó giống đất thế bác?'], ['dien', 'Vì nó là đất. Nhà cháu vừa mua đất của người ta về đổ vào đất mình.'], ['dien', 'Lần sau xem bao: phải có tên nhà máy, địa chỉ, tỷ lệ chất, hạn dùng. Mua ở đại lý thì giữ lấy hóa đơn.']];
        } },
      { label: 'Thôi, ra đại lý', cost: 'không mất gì',
        act: () => [['dien', 'Phải. Bao thật có tên nhà máy, địa chỉ, tỷ lệ chất, hạn dùng. Nhớ lấy hóa đơn.'], ['lam', 'Thế một nghìn lượt khen kia…'], ['dien', 'Người ta khen giao hàng nhanh đấy.']] },
    ],
  },
  // ---------- Đợt 3 ----------
  nho_nham: {
    title: 'Cỏ hay lúa?', p: 0.7, when: (g) => g.state.crop?.methods.weed === 'self' && g.state.crop.log.some((x) => x.task === 'weed' && g.state.day - x.day <= 3),
    lines: () => [
      ['dien', 'Cháu nhổ cỏ xong rồi à? Nhanh thế.'],
      ['dien', 'Sao lúa nằm trên bờ, mà cỏ lồng vực vẫn đứng dưới ruộng?'],
      ['lam', 'Cháu tưởng cây nào cao hơn là lúa.'],
    ],
    choices: [{ label: 'Nhìn lại cho kỹ', cost: 'chạm cỏ để nhổ, đừng chạm lúa', play: 'co',
      act: (g, x) => {
        if (x > 0.75) { note(g, 'Phân biệt được cỏ lồng vực với lúa'); mood(g, 2); return [['dien', 'Đấy, nhìn ra rồi. Cỏ lồng vực gân trắng, gốc tím đỏ, cổ lá trơn.']]; }
        g.state.crop.weedLoss += 0.01 * (1 - x);
        note(g, 'Làm cỏ nhổ nhầm cả lúa');
        return [['lam', 'Cháu xóa nhầm file rồi bác ạ.'], ['dien', 'Dặm lại đi. Nhìn cổ lá ấy: lúa có cái lưỡi trắng với túm lông, lồng vực thì trơn.']];
      } }],
  },
  bu_nhin: {
    title: 'Bù nhìn mặc sơ mi', p: 0.3, when: (g) => frac(g) > 0.8 && !fun(g).bunhin,
    lines: () => [
      ['ong_bay', 'Chào Lâm! Trưa nắng thế mà đứng giữa ruộng à?'],
      ['lam', 'Cháu ở đây mà bác. …Thế kia là ai?'],
      ['bu_nhin', '(sơ mi trắng, thẻ nhân viên, đứng rất nghiêm túc)'],
      ['bin', 'Con làm đấy! Chim sợ lắm bố ạ. Con thấy nó giống bố lúc họp.'],
    ],
    choices: [
      { label: 'Để nguyên', cost: 'nó đứng đấy luôn', act: (g) => { fun(g).bunhin = 'somi'; mood(g, 3); note(g, 'Bù nhìn mặc áo công ty, cả làng chào nhầm'); return [['ong_bay', 'Nó đứng thẳng hơn cháu đấy.']]; } },
      { label: 'Đòi lại cái áo', cost: 'áo còn mới', act: (g) => { fun(g).bunhin = 'tuan'; note(g, 'Bù nhìn đổi sang mặc áo anh Tuấn'); return [['bin', 'Thế con lấy áo chú Tuấn vậy.'], ['tuan', 'Ơ, ai phơi áo em ngoài ruộng thế?']]; } },
    ],
  },
  hop_bo: {
    title: 'Họp trên bờ ruộng', p: 0.05, when: (g) => yearOf(g.state.day) <= 1 && g.state.cropNo >= 1 && frac(g) > 0.1,
    lines: () => [
      ['dt', 'Anh Lâm ơi, máy chủ sập rồi! Mật khẩu là gì anh?'],
      ['lam', 'Anh nghỉ việc nửa năm rồi em.'],
      ['vit', 'Quác quác quác quác!'],
      ['dt', 'Anh đang họp với khách nước ngoài ạ?'],
    ],
    choices: [
      { label: 'Giúp lần cuối', cost: '+500k, mất nửa ngày công', act: (g) => { g.earn('oddJob', 500000); spend(g, 0.5); note(g, 'Cứu máy chủ từ bờ ruộng, có đàn vịt dự họp'); return [['lam', 'Tắt đi bật lại. …Đấy, được rồi đấy.'], ['dt', 'Anh đúng là huyền thoại! Cho em gửi lời chào mấy anh khách.'], ['vit', 'Quác.']]; } },
      { label: '"Anh nghỉ rồi em."', cost: 'cất điện thoại', act: (g) => { mood(g, 4); note(g, 'Từ chối cứu máy chủ để thăm nước'); return [['bin', 'Bố cười gì thế?'], ['lam', 'Không có gì. Ruộng đẹp nhỉ.']]; } },
    ],
  },
  ban_ve: {
    title: 'Cấy theo bản vẽ', p: 0.8, when: (g) => working(g, 'transplant') && yearOf(g.state.day) >= 1,
    lines: () => [
      ['lam', 'Năm nay cháu có bản vẽ. Khóm cách khóm 18 phân, sai số nửa phân.'],
      ['dien', 'Cháu cầm thước dây xuống ruộng thật à?'],
      ['bin', 'Nửa buổi bố cấy được ba hàng. Con đếm rồi.'],
    ],
    choices: [
      { label: 'Cấy chuẩn tới cùng', cost: 'mất thêm 1 ngày công, hàng thẳng tắp', act: (g) => { spend(g, 1); mood(g, 3); note(g, 'Cấy lúa bằng thước dây'); return [['dien', 'Thẳng thật. Nhìn từ trên trời xuống chắc đẹp.'], ['dien', 'Tiếc là lúa nó không nhìn từ trên trời.']]; } },
      { label: 'Cất thước, cấy bằng mắt', cost: 'không mất gì', act: () => [['dien', 'Mắt người ta cũng là thước đấy. Cổ điển, nhưng tôn trọng.'], ['ha', 'Bác Điền biết câu đấy từ đâu thế ạ?']] },
    ],
  },
  mua_rao: {
    title: 'Mưa! Mưa rồi!', p: 0.9, when: (g) => g.state.weather.rainCm > 1 && g.state.drying.some((l) => l.kg > 30),
    lines: () => [
      ['ba_tam', 'Mưa! Mưa kìa! Thóc nhà ai còn ngoài sân?'],
      ['thao', 'Thóc nhà mình! Anh ơi bạt đâu!'],
    ],
    choices: [{ label: 'Chạy ra gom thóc', cost: 'vuốt để dồn thóc vào bạt', play: 'mua',
      act: (g, x) => {
        const part = g.state.assets.brick_yard ? 0.99 : 0.97;
        for (const l of g.state.drying) l.quality = Math.min(1, l.quality / part ** x); // gom kịp thì gỡ lại phần giảm chất hôm nay
        note(g, x > 0.8 ? 'Cứu được sân thóc trước cơn mưa' : 'Chạy mưa không kịp, thóc ướt một góc sân');
        return x > 0.8 ? [['thao', 'Kịp rồi! Khô nguyên!'], ['tuan', 'Nhà em thì không kịp. Nhà em giờ có ruộng trong sân.']] : [['thao', 'Ướt mất một góc. Mai nắng phơi lại vậy.'], ['ga', '(đứng dưới mái hiên, khô ráo, quan sát)']];
      } }],
  },
  dam_cuoi: {
    title: 'Ba đám cưới một tháng', p: 0.08, when: (g) => monthOf(g.state.day) >= 9 && monthOf(g.state.day) <= 11,
    lines: () => [
      ['thao', 'Tháng này ba đám. Nhà ông Bảy, nhà cô Hạnh, với một đám… em không biết là ai.'],
      ['lam', 'Không biết sao lại mời?'],
      ['thao', 'Người quen của người quen của ông Bảy. Ảnh cưới ghi "Một ngày trăm họ, một đời đôi ta".'],
      ['lam', 'Trăm họ, mỗi họ một phong bì.'],
    ],
    choices: [
      { label: 'Đi cả ba đám', cost: 'thêm 600k; nhà Tuấn, ông Bảy nhớ ơn, nợ mình mỗi nhà 1 ngày công', act: (g) => { g.pay('ceremony', 600000); for (const k of ['tuan', 'bay']) g.swap[k] = Math.min(3, g.swap[k] + 1); note(g, 'Đi ba đám cưới, có một đám không biết là ai'); return [['ong_bay', 'Quý hóa quá. Mùa tới nhà cháu bận cứ gọi bác.'], ['bin', 'Con ăn được ba cái đùi gà, bố ạ.']]; } },
      { label: 'Gửi phong bì', cost: 'thêm 300k', act: (g) => { g.pay('ceremony', 300000); return [['thao', 'Em ghi tên anh to vào, kẻo người ta tưởng của nhà khác.']]; } },
      { label: 'Cáo ốm', cost: 'không mất tiền', act: (g) => { mood(g, -2); note(g, 'Cáo ốm trốn đám cưới, gặp ngay cô dâu ở chợ'); return [['lam', 'Anh ốm… khụ khụ…'], ['hanh', 'Ơ anh Lâm! Đi chợ à? Khỏe nhỉ! Em cô dâu đây này.']]; } },
    ],
  },
  loa_nham: {
    title: 'Loa đọc nhầm', p: 0.35, when: (g) => lastCrop(g) && !lastCrop(g).failed && g.state.day - lastCrop(g).day < 20 && g.state.day - lastCrop(g).day > 1,
    lines: (g) => [
      ['loa', 'Biểu dương hộ anh Lâm IT, vụ này thu hoạch hai tấn một sào!'],
      ['lam', `Hai tấn gì! ${num(Math.round(lastCrop(g).kgPerSao))} cân thôi!`],
      ['ong_bay', 'Lâm ơi! Mở cổng cho bác! Bác mang theo sổ rồi!'],
    ],
    choices: [
      { label: 'Ra ủy ban đính chính', cost: 'mất một phần tư ngày công', act: (g) => { spend(g, 0.25); return [['loa', 'Đính chính: không phải hai tấn. Xin nhắc lại, không phải. Anh Lâm rất buồn.'], ['lam', 'Cháu có bảo là buồn đâu.']]; } },
      { label: 'Kệ, hôm sau là quên', cost: 'cả làng kéo sang hỏi bí quyết', act: (g) => { fun(g).hot = true; mood(g, 3); note(g, 'Loa phường báo nhà mình được hai tấn một sào'); return [['ba_tam', 'Cháu bỏ cái gì vào ruộng, bỏ cho bà với.'], ['lam', 'Dạ… mồ hôi ạ.'], ['ba_tam', 'Mua ở đâu?']]; } },
    ],
  },
  hoa_don: {
    title: 'Hóa đơn trong túi áo', p: 0.35, free: true, every: 720, when: (g) => Object.values(g.state.assets).some((a) => g.state.day - a.boughtDay < 12),
    lines: () => [
      ['thao', 'Anh, hóa đơn này là gì? "Một cuốc. Loại có đèn."'],
      ['thao', 'Sao cuốc lại có đèn?'],
      ['lam', 'Để… cuốc buổi tối.'],
    ],
    choices: [
      { label: 'Nhận lỗi', cost: 'ăn cơm hơi im', act: (g) => { mood(g, -1); note(g, 'Bị phát hiện mua cuốc có đèn'); return [['thao', 'Thế đèn có sáng không?'], ['lam', 'Sáng lắm.'], ['thao', 'Tối nay ra cuốc luôn nhé.']]; } },
      { label: 'Đổ cho Bin', cost: 'Bin đang đứng ngay đấy', act: (g) => { mood(g, -2); note(g, 'Đổ tội mua cuốc có đèn cho con, thất bại'); return [['bin', 'Con có ảnh bố thử đèn này mẹ.'], ['thao', '…'], ['lam', '…']]; } },
    ],
  },
  khoa_hoc: {
    title: 'Triệu phú ruộng đồng', p: 0.06, when: (g) => !g.state.crop && idle(g) && g.state.cash > 2e6,
    lines: () => [
      ['tuan', 'Anh! Khóa "Triệu phú ruộng đồng", còn ba trăm nghìn! Thầy này thu nhập khủng lắm!'],
      ['lam', 'Thầy trồng gì?'],
      ['tuan', 'Thầy… bán khóa học.'],
    ],
    choices: [
      { label: 'Mua thử', cost: 'mất 300k', act: (g) => { if (!g.pay('gadget', 300000)) return [['lam', 'Thôi, hết tiền.']]; note(g, 'Mua khóa học 300k, nhận được hai chữ "đam mê"'); return [['dt', 'Chào mừng học viên! Bài một, cũng là bài cuối: hãy đam mê.'], ['dien', 'Câu ấy bác nói không lấy tiền.']]; } },
      { label: 'Không mua', cost: 'giữ 300k', act: () => [['tuan', 'Em mua rồi. Để em kể lại cho: "Hãy đam mê." Hết.'], ['lam', 'Cảm ơn chú. Tiết kiệm được ba trăm.']] },
    ],
  },
  du_an: {
    title: 'Dự án của anh Tuấn', p: 0.05, when: (g) => idle(g) && g.state.seasons.length > 0 && g.state.cash > 3e6 && !fun(g).duan && !g.state.story?.seen.tuan_di,
    lines: (g) => { const x = PROJECTS[(fun(g).duanN ?? 0) % PROJECTS.length]; return [
      ['tuan', `Anh Lâm, dự án mới: ${x[0]}! Góp năm trăm thôi.`],
      ['tuan', x[1]],
      ['thao', 'Dự án ma đấy anh.'],
    ]; },
    choices: [
      { label: 'Góp 500k', cost: 'hai tháng sau mới biết', act: (g) => {
        const f = fun(g), n = f.duanN ?? 0;
        if (!g.pay('gadget', 500000)) return [['lam', 'Anh cũng hết tiền rồi.']];
        f.winner ??= Math.floor(fixed(f.rng, 4, 4) * PROJECTS.length); // mỗi ván đúng một dự án có lãi
        f.duan = { n: n % PROJECTS.length, day: g.state.day }; f.duanN = n + 1;
        return [['tuan', 'Anh là cổ đông số một! Cũng là số cuối.']];
      } },
      { label: 'Chúc chú thành công', cost: 'không góp', act: (g) => { const f = fun(g); f.duanN = (f.duanN ?? 0) + 1; return [['tuan', 'Sau này đừng bảo em không rủ nhé!']]; } },
    ],
  },
  du_an_kq: {
    title: 'Báo cáo cổ đông', p: 1, free: true, when: (g) => fun(g).duan && g.state.day - fun(g).duan.day >= 60,
    lines: (g) => { const f = fun(g), x = PROJECTS[f.duan.n]; return f.duan.n === f.winner
      ? [['tuan', `Anh ơi! Dự án ${x[0]}… có lãi!`], ['thao', 'Cái gì?'], ['tuan', 'Phần anh một triệu hai. Em cũng không hiểu vì sao.'], ['lam', 'Đừng sửa gì cả. Đang chạy thì đừng động vào.']]
      : [['tuan', `Anh ơi, về dự án ${x[0]}…`], ['tuan', x[2]], ['lam', 'Năm trăm ấy coi như học phí.']]; },
    done: (g) => { const f = fun(g), x = PROJECTS[f.duan.n]; if (f.duan.n === f.winner) { g.earn('gift', 1200000); note(g, `Dự án ${x[0]} của Tuấn có lãi thật`); award(g, 'co_dong'); } else note(g, `Mất 500k vào dự án ${x[0]}`); f.duan = null; },
  },
  clip: {
    title: 'Một triệu lượt xem', p: 0.06, when: (g) => fun(g).diary.some((x) => /dép|đỉa/.test(x.text)) && idle(g),
    lines: () => [
      ['ha', 'Bố ơi, bố nổi tiếng rồi.'],
      ['bin', 'Con quay lúc bố ngã xuống mương. Một triệu người xem rồi ạ.'],
      ['lam', 'Một triệu? …Bố ngã có đẹp không?'],
      ['ha', 'Không ạ.'],
    ],
    choices: [
      { label: 'Để đấy', cost: 'ai gặp cũng hỏi', act: (g) => { g.state.riceDemand = Math.min(E.market.riceDemandMax, g.state.riceDemand + 10); mood(g, 2); note(g, 'Clip ngã mương được một triệu lượt xem'); return [['hanh', 'Anh ngã mương phải không? Khách em hỏi mua gạo của anh đấy, mỗi tháng thêm chục cân.']]; } },
      { label: 'Xóa đi con', cost: 'giữ thể diện', act: () => [['bin', 'Con xóa rồi. Nhưng chú Tuấn đăng lại rồi ạ.'], ['tuan', 'Em ghi nguồn đầy đủ!']] },
    ],
  },
  // ---------- Đợt 4 ----------
  bat_chuot: {
    title: 'Đêm bắt chuột', p: 0.2, free: true, every: 100, when: (g) => frac(g) > 0.15 && frac(g) < 0.45 && !g.state.crop.hunted,
    lines: (g) => (fun(g).hunts ? [['dien', 'Tối nay lại ra đồng nhé. Chuột vụ này cũng không chê lúa nhà cháu đâu.']] : [
      ['loa', 'Tối nay thôn tổ chức bắt chuột bảo vệ lúa. Mang đèn pin, xẻng, và tinh thần.'],
      ['dien', 'Bắt trước lúc lúa làm đòng, khi chuột còn rúc hang bờ. Đào hang, đổ nước, đặt bẫy.'],
      ['dien', 'Một điều bác dặn trước: không bao giờ giăng điện bẫy chuột. Chết người đấy, chết thật.'],
      ['chuot', '(nghe lén)'],
    ]),
    choices: [
      { label: 'Ra đồng', cost: 'chạm vào chuột chạy khỏi hang', play: 'chuot',
        act: (g, x) => {
          const c = g.state.crop, f = fun(g);
          c.hunted = true; c.rat = (c.rat ?? 0) * (1 - E.rats.huntCut * x);
          f.hunts = (f.hunts ?? 0) + 1;
          note(g, x > 0.6 ? 'Đêm bắt chuột thắng lớn' : 'Đêm bắt chuột, chuột thắng');
          if (x > 0.8) award(g, 'chuot');
          return x > 0.6 ? [['dien', 'Khá! Vụ này lúa đỡ bị cắn rồi. Nhớ lấp hang lại kẻo hỏng bờ.'], ['tuan', 'Em bắt được một con. Nó cũng bắt được em.']] : [['chuot', '(đi thong thả về hang)'], ['dien', 'Thôi, được con nào hay con ấy.']];
        } },
      { label: 'Ở nhà ngủ', cost: 'chuột thì không ngủ', act: (g) => { g.state.crop.hunted = true; return [['chuot', '(rất tán thành)']]; } },
    ],
  },
  vit_con: {
    title: 'Bin muốn nuôi vịt', p: 0.15, free: true, every: 720, when: (g) => g.state.cropNo >= 2 && frac(g) > 0.06 && frac(g) < 0.3 && !g.state.ducks && g.state.cash > 2.5e6,
    lines: () => [
      ['bin', 'Bố ơi mình nuôi vịt đi! Vịt ăn ốc, ăn rầy, ăn cỏ. Nó làm việc mà không cần lương.'],
      ['dien', 'Cháu nó nói đúng đấy. Lúa bén rễ chắc thì thả, bắt đầu trỗ là phải lùa lên.'],
      ['dien', 'Phun thuốc thì nhốt lại. Quên lùa lên là nó rỉa hết bông.'],
    ],
    choices: [
      { label: 'Mua một đàn', cost: `${E.ducks.count} con, ${vnd(E.ducks.count * E.ducks.price)}; ${E.ducks.sellDays} ngày sau bán được`, act: (g) => { if (!g.buyDucks()) return [['bin', 'Thiếu tiền ạ? Con có hai chục.']]; note(g, 'Đón một đàn vịt về làm đồng nghiệp'); return [['vit', 'Quác!'], ['bin', 'Nó bảo nó đồng ý. Thả hay nhốt thì bố vào mục Gia đình, chỗ "Vịt, trâu, hàng xóm".']]; } },
      { label: 'Để vụ khác', cost: 'mua sau trong mục Gia đình', act: () => [['bin', 'Vâng… (nhìn ra mương rất lâu)']] },
    ],
  },
  nghe_con: {
    title: 'Con nghé ngoài chợ', p: 0.08, free: true, every: 1080, when: (g) => yearOf(g.state.day) >= 1 && idle(g) && !g.state.buffalo && !g.state.assets.tractor && g.state.cash > 18e6,
    lines: () => [
      ['bin', 'Bố ơi, ngoài chợ có con nghé, nó đi theo con về tới cổng rồi.'],
      ['dien', 'Nghé khỏe đấy. Nuôi hai năm là cày được, lại có phân bón ruộng. Chậm hơn máy nhưng không uống dầu.'],
      ['bin', 'Con chăn cho! Con đặt tên luôn rồi!'],
    ],
    choices: [
      ...['Wi-Fi', 'Server', 'Cu Tí'].map((name) => ({ label: `Mua, gọi nó là ${name}`, cost: `${vnd(E.buffalo.price)}, mỗi tháng ${vnd(E.buffalo.feedMonth)} và ${E.buffalo.laborMonth} ngày công`, act: (g) => { if (!g.buyBuffalo(name)) return [['bin', 'Thiếu tiền ạ…']]; mood(g, 6); note(g, `Nhà có con nghé tên ${name}`); return [['bin', `${name} ơi! …Nó quay lại này bố!`], ['trau', '(nhai dây điện thoại)']]; } })),
      { label: 'Nhà mình chưa nuôi được', cost: 'dắt trả ra chợ', act: () => [['bin', 'Vâng. Con dắt nó đi chậm thôi.']] },
    ],
  },
  sua_do: {
    title: 'Thợ sửa cả làng', p: 0.04, free: true, every: 75, when: (g) => idle(g) && (g.state.seasons.length > 0 || frac(g) > 0.2),
    lines: (g) => { const [name, who] = THINGS[(fun(g).fixes ?? 0) % THINGS.length]; return [
      who === 'loa' ? ['loa', 'Kính mời anh Lâm IT… rè… ra sửa… rè…'] : [who, `Lâm ơi, sang xem hộ ${name} với. Nó tịt từ hôm qua.`],
      ['lam', 'Cháu viết phần mềm mà.'],
      ['bin', 'Bố cứ cắm đúng màu dây là được.'],
    ]; },
    choices: [
      { label: 'Sang sửa', cost: 'ghép dây đúng màu trong 15 giây', play: 'day',
        act: (g, x) => {
          const f = fun(g), [name, who] = THINGS[(f.fixes ?? 0) % THINGS.length];
          f.fixes = (f.fixes ?? 0) + 1;
          if (x < 1) { note(g, `Sửa ${name}, giờ nó kêu to hơn`); return [['lam', 'Cháu nghĩ nó cần… thay cái mới ạ.'], [who, 'Thôi không sao. Ít ra nó có khói.']]; }
          f.fixed = (f.fixed ?? 0) + 1; note(g, `Sửa được ${name}`);
          if (f.fixed >= 3) award(g, 'tho_sua');
          if (who === 'ong_bay') { g.swap.bay = Math.min(3, g.swap.bay + 1); return [['ong_bay', 'Chạy rồi! Bác nợ cháu một ngày công nhé.'], ['trau', '(ghen tị với máy bơm)']]; }
          mood(g, 3); return who === 'loa' ? [['loa', 'A lô, a lô! Cảm ơn anh Lâm! Nghe rõ cả sang thôn bên!'], ['dien', 'Trả nó về như cũ được không cháu?']] : [['ba_tam', 'Mát quá! Cho cháu buồng chuối, cầm về!']];
        } },
      { label: 'Cháu đang dở tay', cost: 'không sao cả', act: (g) => { const f = fun(g); f.fixes = (f.fixes ?? 0) + 1; return [['ba_tam', 'Ừ, thế để bà gõ cho nó mấy cái.']]; } },
    ],
  },
};

// Gọi mỗi sáng khi ruộng không có việc gấp. Trả về id tình huống hoặc null.
export function pickEvent(g) {
  const s = g.state, f = fun(g);
  if (s.over || s.storm || s.duel || s.day < (f.hush ?? 0)) return null;
  const part = s.crop ? s.cropNo : -s.cropNo; // trong vụ và lúc nông nhàn đếm riêng
  if (f.no !== part) { f.no = part; f.n = 0; }
  const last = s.seasons.at(-1);
  if (last?.failed && !s.crop && last.day !== undefined && s.day - last.day < 10) return null; // vừa mất mùa thì không đùa
  for (const [id, e] of Object.entries(EVENTS)) {
    if (!e.free && (f.n >= PER_CROP || s.day - f.last < GAP || s.day - (f.seen[id] ?? -NO_REPEAT) < NO_REPEAT)) continue;
    if (e.free && (s.day - (f.any ?? -99) < 5 || (e.every && s.day - (f.seen[id] ?? -1e9) < e.every))) continue;
    if (!e.when(g) || rand(f) >= e.p) continue;
    f.seen[id] = s.day; f.any = s.day;
    if (!e.free) { f.last = s.day; f.n += 1; }
    return id;
  }
  return null;
}

// ---------- Danh hiệu làng đặt ----------
const done = (g) => g.state.seasons.filter((x) => !x.failed);
export const TITLES = {
  anh_it: ['Anh IT về tập làm ruộng', 'Về làng', () => true],
  lua_bun: ['Vua lội bùn', 'Tự cấy từ 5 sào trở lên trong một vụ', (g) => g.state.crop?.phase === 'growing' && g.state.crop.methods.transplant === 'self' && g.state.crop.area >= 5],
  dia: ['Kẻ sống sót sau đỉa', 'Gặp đỉa'],
  trau: ['Người mà trâu cũng nể', 'Tha cho con trâu ông Bảy'],
  doan_tu: ['Đôi dép đoàn tụ', 'Tìm lại được chiếc dép'],
  phan: ['Chuyên gia phân bón (tự phong)', 'Bón thừa đạm', (g) => (g.state.crop?.applied.n ?? 0) > E.inputs.need.n * 1.3],
  hai_ta: ['Hai tạ', 'Gặt được 200 kg một sào', (g) => done(g).some((x) => x.kgPerSao >= 200)],
  ky_su: ['Kỹ sư ruộng', 'Đoán đúng bệnh cho lúa 10 lần', (g) => (fun(g).right ?? 0) >= 10],
  vit: ['Tổng tư lệnh vịt', 'Bán được một đàn vịt'],
  chuot: ['Khắc tinh của chuột', 'Bắt chuột đạt trên 80%'],
  tho_sua: ['Thợ sửa cả làng', 'Sửa được 3 món đồ'],
  co_dong: ['Cổ đông may mắn', 'Trúng đúng dự án có lãi của Tuấn'],
  nguoi_giu: ['Người giữ sổ', 'Viết trang sổ cuối'],
  ket_2: ['Người cấy tốt', 'Bác Điền chấm: cấy tốt'],
  ket_3: ['Nắm vững quy trình', 'Bác Điền chấm: nắm vững cả sáu khâu'],
  nguoi_lang: ['Người của làng', 'Xong hết việc của chương 4'],
  khong_no: ['Không nợ ai', 'Trả hết nợ', (g) => { const f = fun(g); if (g.state.debt > 0) f.owed = true; return f.owed && g.state.debt <= 0 && g.state.arrears <= 0; }],
};
export function award(g, id) { const f = fun(g); if (f.titles.includes(id)) return false; f.titles.push(id); return true; }
// Trả về tên các danh hiệu vừa đạt.
export function newTitles(g) {
  const out = [];
  for (const [id, [name, , test]] of Object.entries(TITLES)) if (test?.(g) && award(g, id) && id !== 'anh_it') out.push(name);
  return out;
}
export const titlesOf = (g) => fun(g).titles;
export const diaryOf = (g, no) => fun(g).diary.filter((x) => x.no === no).map((x) => x.text);
