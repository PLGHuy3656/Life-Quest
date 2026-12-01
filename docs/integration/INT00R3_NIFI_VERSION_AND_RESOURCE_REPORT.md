# INT-00R.3 — NiFi và tài nguyên

Apache công bố NiFi 2.13.0 ngày 26/11/2026, yêu cầu Java 21. Docker Hub của Apache có tag `apache/nifi:2.13.0` cho amd64 và arm64. Tag và digest phải được đối chiếu lại trước khi chạy. [Apache downloads](https://nifi.apache.org/download/) · [Administrator guide](https://nifi.apache.org/nifi-docs/administration-guide.html) · [Apache Docker image](https://hub.docker.com/r/apache/nifi/tags?ordering=last_updated&page=1).

Preflight Windows báo 14,480,244 KiB tổng và 885,392 KiB trống. Docker Linux x86_64 báo 7,166,054,400 bytes được cấp. Tại thời điểm kiểm, Anti QA và Codex QA đã dừng. Các container Primary cũng đang exited, trong khi demo int01a2 đang chạy. Chưa có bằng chứng owner cấp exclusive heavy QA slot. Với JVM heap và non-heap, mức RAM khả dụng này không đủ để xác minh chạy an toàn.

Chưa khởi động NiFi, chưa đo RAM thực tế, chưa kiểm startup, flow, queue, retry hoặc restart. Những kết quả đó phải lấy từ thực nghiệm khi có đủ RAM và slot được điều phối.
