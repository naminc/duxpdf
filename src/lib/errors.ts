import type { T } from "./tools";
const errors: Record<string, string> = {
  invalid:
    "Invalid PDF header. Choose a PDF file.|Đầu tệp PDF không hợp lệ. Hãy chọn tệp PDF.",
  single: "Choose one document at a time.|Chọn từng tài liệu một.",
  pair: "Choose two PDFs to compare.|Chọn hai tệp PDF để so sánh.",
  range:
    "Check the page numbers and ranges.|Hãy kiểm tra số trang và khoảng trang.",
  empty:
    "Add content or select pages before exporting.|Thêm nội dung hoặc chọn trang trước khi xuất.",
  dimensions:
    "Check dimensions, margins and font size.|Kiểm tra kích thước, lề và cỡ chữ.",
  memory:
    "The page exceeds the canvas memory budget. Reduce DPI or split the file.|Trang quá lớn. Giảm DPI hoặc tách tệp.",
  forms:
    "This operation would discard form fields. Use Fill PDF to flatten a copy first.|Thao tác này sẽ mất trường biểu mẫu. Dùng Điền biểu mẫu để làm phẳng bản sao trước.",
  xfa: "XFA forms are unsupported.|Không hỗ trợ biểu mẫu XFA.",
  noform:
    "This PDF has no standard form fields.|PDF không có trường biểu mẫu tiêu chuẩn.",
  unsupported:
    "Unsupported form field. The original is unchanged.|Trường không được hỗ trợ. Tệp gốc không thay đổi.",
  image:
    "Unsupported, damaged or oversized image. Try a smaller PNG or JPEG.|Ảnh lỗi, quá lớn hoặc không hỗ trợ. Thử PNG hoặc JPEG nhỏ hơn.",
  password:
    "Incorrect password or unsupported encryption.|Sai mật khẩu hoặc không hỗ trợ mã hóa.",
  confirm:
    "Enter matching passwords of 1–127 UTF-8 bytes.|Nhập mật khẩu trùng khớp dài 1–127 byte UTF-8.",
  repair:
    "Could not recover the PDF. Check the file header, encryption, missing objects and cross-reference data.|Không thể sửa PDF. Kiểm tra đầu tệp, mã hóa, đối tượng thiếu và bảng tham chiếu.",
  text: "No readable text found. Try OCR or a clearer scan.|Không tìm thấy chữ. Thử OCR hoặc ảnh quét rõ hơn.",
  workflow:
    "Invalid steps. Merge can only appear first. Check page ranges and watermark text.|Bước không hợp lệ. Ghép chỉ được đặt đầu tiên. Kiểm tra trang và nội dung dấu.",
  engine:
    "Unable to process this document. Check the format, page settings and available memory.|Không thể xử lý tài liệu. Kiểm tra định dạng, cài đặt trang và bộ nhớ.",
  storage:
    "Storage unavailable or invalid project file.|Bộ nhớ không khả dụng hoặc dự án không hợp lệ.",
  unlocked:
    "This file opens without a password. No open password to remove.|Tệp đã mở được mà không cần mật khẩu.",
  locked:
    "An open password is required. Use Unlock PDF to create an authorized copy.|Cần mật khẩu mở. Dùng Mở khóa PDF để tạo bản sao được phép.",
};
export function message(e: unknown, t: T) {
  return t(errors[e instanceof Error ? e.message : ""] || errors.engine);
}
