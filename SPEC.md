# Chrome Extension: PII Shield (Manifest V3)

Mục tiêu: bảo vệ PII trước khi gửi cho chatbot AI (ChatGPT, Claude, Gemini). Toàn bộ xử lý local, không gửi gì ra ngoài ngoại trừ tải model 1 lần từ Hugging Face.

## 1. Content script
Theo dõi ô nhập liệu và paste/submit trên các trang chatbot (chatgpt.com, claude.ai, gemini.google.com). Trước khi gửi, lấy văn bản và chạy phát hiện PII.

## 2. Phát hiện PII 2 lớp
- Lớp 1 (rule, rules/ directory, có unit test riêng, KHÔNG phụ thuộc DOM):
  - email
  - SĐT VN: 0[3-9]xxxxxxxx (10 số) và +84 dạng tương đương
  - CCCD: đúng 12 số (không match nếu nằm trong chuỗi số dài hơn - dùng word boundary)
  - CMND: đúng 9 số
  - số thẻ: regex hình dạng + kiểm tra Luhn thật (viết hàm luhnCheck riêng, có test với số đúng/sai)
  - số tài khoản / IBAN: regex hình dạng + validate mod-97 cho IBAN
  - API key/token: AKIA... (AWS), ghp_... (GitHub), sk-... (OpenAI-style), "-----BEGIN ... PRIVATE KEY-----" ... "-----END ... PRIVATE KEY-----" (multi-line, phải capture toàn bộ block)
- Lớp 2 (model): dùng package npm "@newmean-ai/pii" (model newmean-ai/pii-small, ONNX int4, ~7MB, WASM) để bắt tên người, địa chỉ, thực thể ngữ cảnh. Đọc README/types thật của package đã cài trong node_modules, code đúng theo API thật của nó, không bịa API.
- Gộp 2 lớp: loại trùng lặp theo offset, nếu 2 span chồng nhau thì ưu tiên span dài hơn.

## 3. Placeholder
Thay mỗi PII bằng placeholder có thứ tự: [EMAIL_1], [EMAIL_2], [PHONE_1], [PERSON_1], v.v. Bảng ánh xạ placeholder -> giá trị gốc CHỈ giữ trong biến JS ở bộ nhớ content script của session (KHÔNG dùng chrome.storage, KHÔNG dùng chrome.storage.session, KHÔNG dùng IndexedDB). Giá trị giống nhau trong cùng tab phải map ra cùng placeholder.

## 4. UI xem trước
Hiển thị modal (Shadow DOM) xem trước: văn bản đã che, các mục bị che tô màu theo loại. 3 nút: "Gửi bản đã che" (mặc định/focus), "Gửi bản gốc", "Hủy". Phải chèn text đã che vào lại ô nhập thật của ChatGPT/Claude/Gemini (các ô này là contenteditable kiểu ProseMirror/Quill, set .value hoặc .textContent KHÔNG hoạt động) - dùng execCommand('insertText') hoặc InputEvent/beforeinput đúng cách, và chặn Enter/nút Send ở capture phase cho tới khi người dùng quyết định.

## 5. Khôi phục placeholder khi AI trả lời
Dùng MutationObserver quan sát khung trả lời của AI, khi thấy placeholder dạng [LOAI_n] thì thay bằng giá trị gốc CHỈ trên hiển thị (thay text node, KHÔNG dùng innerHTML để tránh XSS). Không gửi gì đi, chỉ hiển thị cục bộ. Mapping hết hiệu lực khi đóng tab/reload.

## 6. Trang Options
Bật/tắt từng loại PII (email, phone, cccd, cmnd, card, bank, apikey, person, address...). Thêm từ khóa tùy chỉnh allowlist (luôn bỏ qua) / denylist (luôn che).

## Ràng buộc bảo mật bắt buộc
- Không gửi văn bản, bảng ánh xạ, hay log ra server ngoài. Không gọi API bên thứ 3 lúc xử lý.
- Model chỉ tải 1 lần từ Hugging Face lúc cài/lần đầu dùng, verify SHA-256 rồi cache (chrome.storage CHỈ được lưu model binary/cache đã verify hash, KHÔNG được lưu text/mapping).
- CSP trong manifest: script-src 'self' 'wasm-unsafe-eval'; object-src 'self'. KHÔNG 'unsafe-eval'. KHÔNG tải onnxruntime-web .wasm từ CDN (jsdelivr) lúc runtime - phải bundle file wasm local trong extension và set wasmPaths/ wasmPathOverride tới file local.
- Model WASM chạy trong offscreen document (chrome.offscreen.createDocument) để không treo content script / trang chat. service worker điều phối message giữa content script <-> offscreen.
- host_permissions tối thiểu: chỉ chatgpt.com, claude.ai, gemini.google.com (và domain con cần thiết), huggingface.co + CDN LFS của nó (cdn-lfs.huggingface.co) chỉ để tải model 1 lần - ghi rõ trong README là ngoại lệ cần thiết này.

## Kiến trúc file
- manifest.json
- content-script/ (inject vào trang chat, modal UI, insertText helper, mutation observer khôi phục)
- background/ (service worker điều phối + quản lý settings)
- offscreen/ (offscreen.html + offscreen.js chạy model ONNX qua @newmean-ai/pii)
- rules/ (regex + luhn + iban mod97, mỗi hàm export riêng, có unit test bằng ví dụ node test runner hoặc vitest)
- options/ (options.html/js/css)
- test/ hoặc rules/*.test.js
- README.md: hướng dẫn load unpacked, build, chạy test, giải thích ngoại lệ host_permissions cho huggingface.co, SHA-256 pin của model file, danh sách rủi ro còn lại (model bỏ sót tên hiếm, không phải giải pháp ẩn danh hoàn toàn, false positive/negative, v.v.)

## Test & tiêu chí chấp nhận
- Unit test cho từng regex: mẫu tiếng Việt, mẫu positive/negative. Luhn test có case sai 1 chữ số bị reject. IBAN test dùng mod-97. CCCD 12 số không bị match nhầm khi nằm giữa chuỗi số dài hơn.
- Bộ test PII tiếng Việt: tên người Việt có dấu (ví dụ "Nguyễn Văn An"), địa chỉ Hà Nội, SĐT, CCCD - viết script đo và IN RA báo cáo recall theo từng loại PII (không hardcode số liệu, phải tính từ kết quả test thật).
- Script đo: kích thước thư mục build (dist), thời gian xử lý văn bản 2000 ký tự (dùng model qua Node/offscreen logic), ước lượng RAM qua process.memoryUsage() khi chạy model trong Node - ghi rõ trong README đây là proxy đo bằng Node, không phải số đo thật trong Chrome.
- Mục tiêu độ trễ: xử lý văn bản 2000 ký tự không vượt 1 giây.

## QUAN TRỌNG
Chỉ làm việc trong thư mục project này: C:\Users\black\WebstormProjects\pii-shield-extension
Không tự ý dùng eval hoặc remote code.
KHÔNG delegate cho agent/CLI khác (không gọi `claude`).
