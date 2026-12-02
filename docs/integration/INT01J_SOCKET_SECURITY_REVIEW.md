# INT01J SOCKET SECURITY REVIEW

Foundation 54725ff có JWT sid và session verification, deny conversation adapter mặc định. Kiểm mỗi outbound và mỗi packet cùng poll 5 giây, expire theo token. Chưa xác minh PostgreSQL session thật hoặc multi-process, chưa có membership adapter, typing, message handler hay realtime delivery của Messenger.
