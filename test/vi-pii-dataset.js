// Vietnamese PII ground-truth dataset for measurement (scripts/measure-recall.mjs).
//
// All values are synthetic samples written for this dataset (card numbers are
// the well-known processor test numbers). Each span is { type, text } where
// `text` is the EXACT substring of the sample `text` to be found; the measure
// script resolves it to offsets and checks that it occurs exactly once.
// PERSON / ADDRESS can only be found by the model layer — the rules layer has
// no detectors for them by design (expected 0 rules recall, see recall report).

const GITHUB_TOKEN = 'ghp_' + 'aB1'.repeat(12); // ghp_ + 36 chars

export const VI_PII_DATASET = [
  {
    id: 'vi-01',
    text: 'Khách hàng Nguyễn Văn An gửi email an.nguyen@example.com và gọi 0912345678.',
    spans: [
      { type: 'PERSON', text: 'Nguyễn Văn An' },
      { type: 'EMAIL', text: 'an.nguyen@example.com' },
      { type: 'PHONE', text: '0912345678' },
    ],
  },
  {
    id: 'vi-02',
    text: 'Chị Trần Thị Bích Ngọc sống tại 123 Lê Lợi, Hoàn Kiếm, Hà Nội, liên hệ bich.ngoc@gmail.com.',
    spans: [
      { type: 'PERSON', text: 'Trần Thị Bích Ngọc' },
      { type: 'ADDRESS', text: '123 Lê Lợi, Hoàn Kiếm, Hà Nội' },
      { type: 'EMAIL', text: 'bich.ngoc@gmail.com' },
    ],
  },
  {
    id: 'vi-03',
    text: 'Anh Phạm Minh Đức, CCCD 079123456789, SĐT +84912345678.',
    spans: [
      { type: 'PERSON', text: 'Phạm Minh Đức' },
      { type: 'CCCD', text: '079123456789' },
      { type: 'PHONE', text: '+84912345678' },
    ],
  },
  {
    id: 'vi-04',
    text: 'Em Lê Hoàng Nam ở ngõ 10 phố Huế, quận Hai Bà Trưng, Hà Nội. Số CMND cũ 162345678.',
    spans: [
      { type: 'PERSON', text: 'Lê Hoàng Nam' },
      { type: 'ADDRESS', text: 'ngõ 10 phố Huế, quận Hai Bà Trưng, Hà Nội' },
      { type: 'CMND', text: '162345678' },
    ],
  },
  {
    id: 'vi-05',
    text: 'Vũ Thu Hằng (hang.vu@congty.vn) thanh toán bằng thẻ 4111 1111 1111 1111.',
    spans: [
      { type: 'PERSON', text: 'Vũ Thu Hằng' },
      { type: 'EMAIL', text: 'hang.vu@congty.vn' },
      { type: 'CARD', text: '4111 1111 1111 1111' },
    ],
  },
  {
    id: 'vi-06',
    text: 'Đỗ Văn Hùng đặt hàng giao về 45 Nguyễn Huệ, quận 1, TP. Hồ Chí Minh, gọi 0327654321.',
    spans: [
      { type: 'PERSON', text: 'Đỗ Văn Hùng' },
      { type: 'ADDRESS', text: '45 Nguyễn Huệ, quận 1, TP. Hồ Chí Minh' },
      { type: 'PHONE', text: '0327654321' },
    ],
  },
  {
    id: 'vi-07',
    text: 'Bùi Thị Lan Anh chuyển khoản tới IBAN GB29 NWBK 6016 1331 9268 19.',
    spans: [
      { type: 'PERSON', text: 'Bùi Thị Lan Anh' },
      { type: 'IBAN', text: 'GB29 NWBK 6016 1331 9268 19' },
    ],
  },
  {
    id: 'vi-08',
    text: 'Hồ Chí Dũng dùng API key AKIAIOSFODNN7EXAMPLE để gọi hệ thống.',
    spans: [
      { type: 'PERSON', text: 'Hồ Chí Dũng' },
      { type: 'API_KEY', text: 'AKIAIOSFODNN7EXAMPLE' },
    ],
  },
  {
    id: 'vi-09',
    text: 'Đặng Thu Thảo cấp lại CCCD 001202345678 và đổi số điện thoại 0988 123 456.',
    spans: [
      { type: 'PERSON', text: 'Đặng Thu Thảo' },
      { type: 'CCCD', text: '001202345678' },
      { type: 'PHONE', text: '0988 123 456' },
    ],
  },
  {
    id: 'vi-10',
    text: 'Ngô Quốc Bảo gửi CV tới tuyendung@abc.com.vn hôm qua.',
    spans: [
      { type: 'PERSON', text: 'Ngô Quốc Bảo' },
      { type: 'EMAIL', text: 'tuyendung@abc.com.vn' },
    ],
  },
  {
    id: 'vi-11',
    text: 'Trương Mỹ Linh nhà ở 8 Phạm Ngọc Thạch, Đống Đa, Hà Nội, CMND 015987654.',
    spans: [
      { type: 'PERSON', text: 'Trương Mỹ Linh' },
      { type: 'ADDRESS', text: '8 Phạm Ngọc Thạch, Đống Đa, Hà Nội' },
      { type: 'CMND', text: '015987654' },
    ],
  },
  {
    id: 'vi-12',
    text: 'Võ Minh Tuấn gọi 0905123456 báo hỏng thiết bị ở 22 Trần Hưng Đạo, Hà Nội.',
    spans: [
      { type: 'PERSON', text: 'Võ Minh Tuấn' },
      { type: 'PHONE', text: '0905123456' },
      { type: 'ADDRESS', text: '22 Trần Hưng Đạo, Hà Nội' },
    ],
  },
  {
    id: 'vi-13',
    text: 'Đoàn Hải Yến dùng thẻ 5500005555555559 để mua vé máy bay.',
    spans: [
      { type: 'PERSON', text: 'Đoàn Hải Yến' },
      { type: 'CARD', text: '5500005555555559' },
    ],
  },
  {
    id: 'vi-14',
    text: 'Hoàng Anh Tuấn có email hoangtuan.dev@gmail.com và CCCD 034205123456.',
    spans: [
      { type: 'PERSON', text: 'Hoàng Anh Tuấn' },
      { type: 'EMAIL', text: 'hoangtuan.dev@gmail.com' },
      { type: 'CCCD', text: '034205123456' },
    ],
  },
  {
    id: 'vi-15',
    text: 'Phan Thị Mai Phương tạm trú tại 99 Kim Mã, Ba Đình, Hà Nội.',
    spans: [
      { type: 'PERSON', text: 'Phan Thị Mai Phương' },
      { type: 'ADDRESS', text: '99 Kim Mã, Ba Đình, Hà Nội' },
    ],
  },
  {
    id: 'vi-16',
    text: 'Đinh Công Tráng gọi +84 912 345 678 để xác nhận lịch hẹn vào sáng mai.',
    spans: [
      { type: 'PERSON', text: 'Đinh Công Tráng' },
      { type: 'PHONE', text: '+84 912 345 678' },
    ],
  },
  {
    id: 'vi-17',
    text: 'Đỗ Thu Hằng gửi hồ sơ qua dohang@noibaivector.vn, số CCCD 027198765432.',
    spans: [
      { type: 'PERSON', text: 'Đỗ Thu Hằng' },
      { type: 'EMAIL', text: 'dohang@noibaivector.vn' },
      { type: 'CCCD', text: '027198765432' },
    ],
  },
  {
    id: 'vi-18',
    text: `Kỹ sư vận hành dán token ${GITHUB_TOKEN} vào nhật ký hệ thống.`,
    spans: [{ type: 'API_KEY', text: GITHUB_TOKEN }],
  },
];
