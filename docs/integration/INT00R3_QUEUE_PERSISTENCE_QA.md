# INT-00R.3 — Queue persistence

RUNTIME_UNVERIFIED. Compose gắn volume riêng cho conf/flow, flowfile, content, provenance, database và state. Cấu hình volume chỉ là chuẩn bị. Kế hoạch kiểm queue trước/sau restart và recreate, so eventId và receipt, được ghi trong [flow guide](INT00R3_FLOW_IMPORT_GUIDE.md). Chưa có bằng chứng NiFi nhận flow hoặc giữ queue.
