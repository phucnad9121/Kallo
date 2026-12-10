# Windows: nếu không có "make", dùng "mingw32-make" thay thế (cùng cú pháp).

# Trên Windows, gõ "bash" trong PowerShell có thể mở nhầm bash của WSL, nên ta tìm
# bash của Git for Windows dựa vào nơi cài git.
ifeq ($(OS),Windows_NT)
BASH_BIN := "$(shell git --exec-path)/../../../bin/bash.exe"
else
BASH_BIN := bash
endif

.PHONY: up down restart logs ps cli smoke smoke-restart

up:             ## Bật toàn bộ hạ tầng
	docker compose up -d

down:           ## Tắt, vẫn giữ dữ liệu trong volume
	docker compose down

restart:        ## Khởi động lại (cần sau khi sửa file cấu hình)
	docker compose restart

logs:           ## Xem log liên tục, Ctrl+C để thoát
	docker compose logs -f --tail=100

ps:             ## Trạng thái các service
	docker compose ps

cli:            ## Vào dòng lệnh Asterisk, gõ "exit" để thoát
	docker compose exec asterisk asterisk -rvvv

smoke:          ## Kiểm tra nhanh hạ tầng
	$(BASH_BIN) scripts/smoke-day1.sh

smoke-restart:  ## Như smoke, kèm down/up để kiểm tra dữ liệu còn nguyên (A11)
	$(BASH_BIN) scripts/smoke-day1.sh --restart
