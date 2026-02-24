/**
 * Dữ liệu mẫu cho Annota — phong phú, đầy đủ, dài để người dùng dùng ngay và hiểu hệ thống.
 */

import type { Folder, Source, Node, CodeRef, Memo, CodeGroup, Annotation } from "./types"
import { generateId } from "./store"

const now = new Date().toISOString()

const SAMPLE_FOLDER_1_ID = "sample-folder-1"
const SAMPLE_FOLDER_2_ID = "sample-folder-2"
const SAMPLE_SOURCE_1_ID = "sample-source-1"
const SAMPLE_SOURCE_2_ID = "sample-source-2"
const SAMPLE_SOURCE_3_ID = "sample-source-3"
const SAMPLE_SOURCE_4_ID = "sample-source-4"
const SAMPLE_NODE_1_ID = "sample-node-1"
const SAMPLE_NODE_2_ID = "sample-node-2"
const SAMPLE_NODE_3_ID = "sample-node-3"
const SAMPLE_NODE_4_ID = "sample-node-4"
const SAMPLE_NODE_5_ID = "sample-node-5"
const SAMPLE_NODE_6_ID = "sample-node-6"
const SAMPLE_NODE_7_ID = "sample-node-7"

const content1 = `Phỏng vấn sinh viên A — Thái độ với học trực tuyến (Phiên 1, 45 phút)

Người phỏng vấn: Em đã học trực tuyến được khoảng hai năm. Em thấy thuận lợi và khó khăn như thế nào?

Sinh viên A: Về thuận lợi thì em có thể học mọi lúc mọi nơi, tiết kiệm thời gian đi lại. Tài liệu và bài giảng được lưu lại nên em xem lại rất tiện. Em cũng chủ động sắp xếp được lịch ôn thi. Khó khăn là không có tương tác trực tiếp với thầy cô và bạn bè, đôi khi mạng không ổn định ảnh hưởng đến buổi học. Em cũng dễ bị xao nhãng khi ở nhà, phòng học chung với gia đình nên khó tập trung.

Người phỏng vấn: Em có đề xuất gì để cải thiện chất lượng học trực tuyến không?

Sinh viên A: Em nghĩ nên có thêm các hoạt động thảo luận nhóm online, và giảng viên nên gửi tóm tắt bài học sau mỗi buổi để sinh viên dễ ôn tập. Ngoài ra nhà trường nên hỗ trợ gói data hoặc thiết bị cho sinh viên ở vùng khó khăn.

Người phỏng vấn: Em có cảm nhận thế nào về sự hỗ trợ từ giảng viên và nhà trường?

Sinh viên A: Phần lớn thầy cô rất nhiệt tình trả lời tin nhắn và email. Tuy nhiên một số môn chỉ có bài giảng quay sẵn, ít buổi live nên câu hỏi tích lũy khá nhiều. Em mong có thêm giờ office hour trực tuyến theo định kỳ.`

const content2 = `Phỏng vấn sinh viên B — Trải nghiệm hybrid và công nghệ (Phiên 1)

Người phỏng vấn: Năm nay em đã học theo mô hình kết hợp trực tiếp và trực tuyến. Em đánh giá thế nào?

Sinh viên B: Em thích mô hình hybrid hơn là học hoàn toàn online. Các buổi lên lớp giúp em gặp bạn và thầy cô, thảo luận nhóm dễ hơn. Các buổi online em thường dùng để xem bài giảng và làm bài tập. Thuận lợi là linh hoạt, khó khăn là đôi khi quên lịch chuyển đổi giữa hai hình thức.

Người phỏng vấn: Em có gặp vấn đề kỹ thuật nào không?

Sinh viên B: Có. Ở quê em mạng không ổn định, buổi thi trực tuyến một lần bị gián đoạn và em phải làm lại. Em nghĩ nhà trường nên có chính sách hỗ trợ thiết bị hoặc điểm thi cho trường hợp bất khả kháng. Ngoài ra phần mềm thi và nộp bài đôi khi lỗi, cần được nâng cấp và tập huấn kỹ hơn cho sinh viên.`

const content3 = `Ghi chú nhóm — Kết quả thảo luận về mô hình hybrid (Cuộc họp 12/2024)

Nhóm thống nhất: mô hình hybrid (kết hợp trực tuyến và trực tiếp) phù hợp với bối cảnh hiện tại. Các ý kiến chính:
- Sinh viên muốn có ít nhất 30% buổi học trực tiếp để tương tác và thực hành.
- Giảng viên cần được tập huấn thêm về công cụ và phương pháp dạy online.
- Cơ sở hạ tầng mạng và phần mềm cần ổn định để tránh gián đoạn.
- Cần có quy chế rõ ràng về kiểm tra đánh giá trực tuyến (giám sát, quy định thi lại).

Kết luận: Cần có chính sách hỗ trợ thiết bị cho sinh viên khó khăn và đầu tư nâng cấp hạ tầng số cho trường. Đề xuất thành lập tổ hỗ trợ kỹ thuật 24/7 trong kỳ thi.`

const content4 = `Trích văn bản chính sách — Hướng dẫn dạy học trực tuyến (Bộ GD&amp;ĐT, 2021)

Các cơ sở giáo dục đại học chủ động xây dựng kế hoạch chuyển đổi số, bảo đảm hạ tầng công nghệ thông tin và nguồn lực con người. Việc tổ chức dạy học trực tuyến phải bảo đảm chất lượng, công bằng trong tiếp cận; cần có chính sách hỗ trợ người học ở vùng khó khăn, không có điều kiện thiết bị và kết nối mạng. Giảng viên được bồi dưỡng nâng cao năng lực ứng dụng công nghệ và phương pháp sư phạm phù hợp với dạy học trực tuyến. Đánh giá kết quả học tập có thể kết hợp giữa trực tuyến và trực tiếp, bảo đảm tính trung thực và minh bạch.`

export function getSampleFolders(): Folder[] {
  return [
    { id: SAMPLE_FOLDER_1_ID, name: "Dự án mẫu — Học trực tuyến", parentId: null, createdAt: now },
    { id: SAMPLE_FOLDER_2_ID, name: "Phỏng vấn & Ghi chú thực địa", parentId: null, createdAt: now },
  ]
}

export function getSampleSources(): Source[] {
  return [
    {
      id: SAMPLE_SOURCE_1_ID,
      name: "Phỏng vấn sinh viên A — Thái độ học trực tuyến",
      content: content1,
      folderId: SAMPLE_FOLDER_1_ID,
      metadata: { "Người tham gia": "Sinh viên A", "Loại": "Phỏng vấn", "Thời lượng": "45 phút" },
      type: "text",
      createdAt: now,
    },
    {
      id: SAMPLE_SOURCE_2_ID,
      name: "Phỏng vấn sinh viên B — Trải nghiệm hybrid",
      content: content2,
      folderId: SAMPLE_FOLDER_1_ID,
      metadata: { "Người tham gia": "Sinh viên B", "Loại": "Phỏng vấn" },
      type: "text",
      createdAt: now,
    },
    {
      id: SAMPLE_SOURCE_3_ID,
      name: "Ghi chú thảo luận nhóm — Mô hình hybrid",
      content: content3,
      folderId: SAMPLE_FOLDER_1_ID,
      metadata: { "Loại": "Ghi chú nhóm", "Thời gian": "12/2024" },
      type: "text",
      createdAt: now,
    },
    {
      id: SAMPLE_SOURCE_4_ID,
      name: "Trích chính sách — Hướng dẫn dạy học trực tuyến",
      content: content4,
      folderId: SAMPLE_FOLDER_2_ID,
      metadata: { "Nguồn": "Bộ GD&ĐT", "Năm": "2021" },
      type: "text",
      createdAt: now,
    },
  ]
}

export function getSampleNodes(): Node[] {
  return [
    { id: SAMPLE_NODE_1_ID, name: "Thuận lợi", parentId: null, description: "Các yếu tố tích cực của học trực tuyến/hybrid", color: "#3b82f6", createdAt: now },
    { id: SAMPLE_NODE_2_ID, name: "Khó khăn", parentId: null, description: "Rào cản, hạn chế", color: "#ef4444", createdAt: now },
    { id: SAMPLE_NODE_3_ID, name: "Đề xuất cải thiện", parentId: null, color: "#22c55e", createdAt: now },
    { id: SAMPLE_NODE_4_ID, name: "Chính sách / Hạ tầng", parentId: null, description: "Chính sách, đầu tư hạ tầng, hỗ trợ", color: "#a855f7", createdAt: now },
    { id: SAMPLE_NODE_5_ID, name: "Tương tác (thầy–trò, trò–trò)", parentId: null, color: "#06b6d4", createdAt: now },
    { id: SAMPLE_NODE_6_ID, name: "Công cụ & Kỹ thuật", parentId: null, color: "#f97316", createdAt: now },
    { id: SAMPLE_NODE_7_ID, name: "Đánh giá & Thi cử", parentId: null, color: "#ec4899", createdAt: now },
  ]
}

function makeCodeRef(sourceId: string, nodeId: string, excerpt: string, content: string): CodeRef {
  const start = content.indexOf(excerpt)
  const end = start >= 0 ? start + excerpt.length : 0
  return {
    id: generateId(),
    sourceId,
    nodeId,
    start: Math.max(0, start),
    end,
    excerpt: excerpt.slice(0, 80) + (excerpt.length > 80 ? "…" : ""),
    createdAt: now,
  }
}

export function getSampleCodes(): CodeRef[] {
  return [
    makeCodeRef(SAMPLE_SOURCE_1_ID, SAMPLE_NODE_1_ID, "em có thể học mọi lúc mọi nơi, tiết kiệm thời gian đi lại. Tài liệu và bài giảng được lưu lại nên em xem lại rất tiện. Em cũng chủ động sắp xếp được lịch ôn thi", content1),
    makeCodeRef(SAMPLE_SOURCE_1_ID, SAMPLE_NODE_2_ID, "không có tương tác trực tiếp với thầy cô và bạn bè, đôi khi mạng không ổn định ảnh hưởng đến buổi học. Em cũng dễ bị xao nhãng khi ở nhà, phòng học chung với gia đình nên khó tập trung", content1),
    makeCodeRef(SAMPLE_SOURCE_1_ID, SAMPLE_NODE_3_ID, "nên có thêm các hoạt động thảo luận nhóm online, và giảng viên nên gửi tóm tắt bài học sau mỗi buổi để sinh viên dễ ôn tập. Ngoài ra nhà trường nên hỗ trợ gói data hoặc thiết bị cho sinh viên ở vùng khó khăn", content1),
    makeCodeRef(SAMPLE_SOURCE_1_ID, SAMPLE_NODE_5_ID, "Phần lớn thầy cô rất nhiệt tình trả lời tin nhắn và email. Tuy nhiên một số môn chỉ có bài giảng quay sẵn, ít buổi live nên câu hỏi tích lũy khá nhiều. Em mong có thêm giờ office hour trực tuyến theo định kỳ", content1),
    makeCodeRef(SAMPLE_SOURCE_2_ID, SAMPLE_NODE_1_ID, "Em thích mô hình hybrid hơn là học hoàn toàn online. Các buổi lên lớp giúp em gặp bạn và thầy cô, thảo luận nhóm dễ hơn. Các buổi online em thường dùng để xem bài giảng và làm bài tập. Thuận lợi là linh hoạt", content2),
    makeCodeRef(SAMPLE_SOURCE_2_ID, SAMPLE_NODE_2_ID, "đôi khi quên lịch chuyển đổi giữa hai hình thức", content2),
    makeCodeRef(SAMPLE_SOURCE_2_ID, SAMPLE_NODE_2_ID, "Ở quê em mạng không ổn định, buổi thi trực tuyến một lần bị gián đoạn và em phải làm lại", content2),
    makeCodeRef(SAMPLE_SOURCE_2_ID, SAMPLE_NODE_4_ID, "Em nghĩ nhà trường nên có chính sách hỗ trợ thiết bị hoặc điểm thi cho trường hợp bất khả kháng. Ngoài ra phần mềm thi và nộp bài đôi khi lỗi, cần được nâng cấp và tập huấn kỹ hơn cho sinh viên", content2),
    makeCodeRef(SAMPLE_SOURCE_3_ID, SAMPLE_NODE_1_ID, "mô hình hybrid (kết hợp trực tuyến và trực tiếp) phù hợp với bối cảnh hiện tại", content3),
    makeCodeRef(SAMPLE_SOURCE_3_ID, SAMPLE_NODE_2_ID, "Sinh viên muốn có ít nhất 30% buổi học trực tiếp để tương tác và thực hành. Giảng viên cần được tập huấn thêm về công cụ và phương pháp dạy online. Cơ sở hạ tầng mạng và phần mềm cần ổn định để tránh gián đoạn", content3),
    makeCodeRef(SAMPLE_SOURCE_3_ID, SAMPLE_NODE_4_ID, "Cần có chính sách hỗ trợ thiết bị cho sinh viên khó khăn và đầu tư nâng cấp hạ tầng số cho trường. Đề xuất thành lập tổ hỗ trợ kỹ thuật 24/7 trong kỳ thi", content3),
    makeCodeRef(SAMPLE_SOURCE_3_ID, SAMPLE_NODE_7_ID, "Cần có quy chế rõ ràng về kiểm tra đánh giá trực tuyến (giám sát, quy định thi lại)", content3),
    makeCodeRef(SAMPLE_SOURCE_4_ID, SAMPLE_NODE_4_ID, "Các cơ sở giáo dục đại học chủ động xây dựng kế hoạch chuyển đổi số, bảo đảm hạ tầng công nghệ thông tin và nguồn lực con người. Việc tổ chức dạy học trực tuyến phải bảo đảm chất lượng, công bằng trong tiếp cận; cần có chính sách hỗ trợ người học ở vùng khó khăn, không có điều kiện thiết bị và kết nối mạng", content4),
    makeCodeRef(SAMPLE_SOURCE_4_ID, SAMPLE_NODE_6_ID, "Giảng viên được bồi dưỡng nâng cao năng lực ứng dụng công nghệ và phương pháp sư phạm phù hợp với dạy học trực tuyến", content4),
    makeCodeRef(SAMPLE_SOURCE_4_ID, SAMPLE_NODE_7_ID, "Đánh giá kết quả học tập có thể kết hợp giữa trực tuyến và trực tiếp, bảo đảm tính trung thực và minh bạch", content4),
  ]
}

export function getSampleMemos(): Memo[] {
  return [
    {
      id: generateId(),
      title: "Memo — Chủ đề thuận lợi",
      content: "Các ý về thuận lợi học trực tuyến thường xoay quanh: linh hoạt thời gian, tài liệu lưu trữ, tiết kiệm di chuyển, chủ động sắp xếp. Cần so sánh thêm với dữ liệu định lượng (nếu có) về số giờ tiết kiệm và mức độ hài lòng.",
      sourceId: null,
      nodeId: SAMPLE_NODE_1_ID,
      createdAt: now,
      updatedAt: now,
      memoType: "memo",
    },
    {
      id: generateId(),
      title: "Commentary — Khó khăn và chính sách",
      content: "Khó khăn (mạng, tương tác, thiết bị) dẫn đến đề xuất chính sách hỗ trợ thiết bị, hạ tầng và quy chế thi. Đây có thể là luận điểm cho phần thảo luận trong báo cáo: liên hệ với khung chính sách của Bộ (nguồn 4).",
      sourceId: null,
      nodeId: null,
      createdAt: now,
      updatedAt: now,
      memoType: "commentary",
    },
    {
      id: generateId(),
      title: "Theory — Công bằng tiếp cận",
      content: "Khái niệm công bằng trong tiếp cận (equity of access) xuất hiện ở cả phỏng vấn (sinh viên vùng khó) và văn bản chính sách. Có thể đặt trong khung lý thuyết về digital divide và chính sách bù đắp.",
      sourceId: null,
      nodeId: SAMPLE_NODE_4_ID,
      createdAt: now,
      updatedAt: now,
      memoType: "theory",
    },
    {
      id: generateId(),
      title: "Memo — Đánh giá trực tuyến",
      content: "Cả SV B và ghi chú nhóm đều nhắc đến vấn đề thi/đánh giá: gián đoạn mạng, phần mềm lỗi, quy chế giám sát. Nên tổng hợp thành một tiểu chủ đề trong phần Kết quả hoặc Thảo luận.",
      sourceId: null,
      nodeId: SAMPLE_NODE_7_ID,
      createdAt: now,
      updatedAt: now,
      memoType: "memo",
    },
  ]
}

export function getSampleCodeGroups(): CodeGroup[] {
  return [
    {
      id: "sample-group-1",
      name: "Nhóm mã — Trải nghiệm học",
      nodeIds: [SAMPLE_NODE_1_ID, SAMPLE_NODE_2_ID, SAMPLE_NODE_3_ID],
      createdAt: now,
    },
    {
      id: "sample-group-2",
      name: "Nhóm mã — Chính sách & Hạ tầng",
      nodeIds: [SAMPLE_NODE_4_ID, SAMPLE_NODE_6_ID, SAMPLE_NODE_7_ID],
      createdAt: now,
    },
  ]
}

export function getSampleAnnotations(): Annotation[] {
  const source1 = content1
  const excerpt = "office hour trực tuyến theo định kỳ"
  const start = source1.indexOf(excerpt)
  if (start < 0) return []
  return [
    {
      id: generateId(),
      sourceId: SAMPLE_SOURCE_1_ID,
      start,
      end: start + excerpt.length,
      excerpt: "office hour trực tuyến theo định kỳ",
      text: "Ghi chú: Có thể đối chiếu với mô hình office hour của các trường quốc tế.",
      createdAt: now,
    },
  ]
}
