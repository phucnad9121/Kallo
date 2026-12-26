# Windows: nếu không có "make", dùng "mingw32-make" thay thế (cùng cú pháp).

# Trên Windows, gõ "bash" trong PowerShell có thể mở nhầm bash của WSL, nên ta tìm
# bash của Git for Windows dựa vào nơi cài git.
ifeq ($(OS),Windows_NT)
BASH_BIN := "$(shell git --exec-path)/../../../bin/bash.exe"
else
BASH_BIN := bash
endif

.PHONY: secrets firewall up down restart logs ps cli smoke smoke-restart ext-gen creds reload backup restore verify docs-lint load-test gen deploy ai-eval

secrets:        ## Sinh bí mật ngẫu nhiên cho .env (chỉ thay giá trị trống/mẫu)
	$(BASH_BIN) scripts/gen-secrets.sh

firewall:       ## Tường lửa máy chủ Linux (ufw + DOCKER-USER), chạy trước fail2ban
	sudo bash scripts/firewall-setup.sh

up: secrets ext-gen ## Bật toàn bộ hạ tầng (tự sinh bí mật và máy nhánh nếu chưa có)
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

ext-gen:        ## Sinh máy nhánh 101, 102 với mật khẩu ngẫu nhiên (đã có thì bỏ qua)
	$(BASH_BIN) scripts/gen-dev-extensions.sh

creds:          ## In mật khẩu các máy nhánh để đăng nhập softphone
	@$(BASH_BIN) scripts/gen-dev-extensions.sh --show

reload:         ## Khởi động lại Asterisk để nạp cấu hình, đợi tới khi healthy
	docker compose restart asterisk
	docker compose up -d --wait --wait-timeout 90 asterisk

deploy:         ## Triển khai trên VPS: kéo code, sao lưu, build lại, đợi /ready (BRANCH=main)
	@$(BASH_BIN) scripts/deploy.sh

backup:         ## Sao lưu ngay PostgreSQL + file ghi âm vào thư mục backups/
	docker compose run --rm backup sh /opt/backup/backup.sh

restore:        ## Khôi phục bản sao lưu: make restore NAME=20261214-020000 (dừng backend trong lúc chạy)
	docker compose stop backend
	docker compose run --rm backup sh /opt/backup/restore.sh $(NAME)
	docker compose up -d --wait --wait-timeout 90 backend

smoke:          ## Kiểm tra nhanh hạ tầng + viễn thông
	$(BASH_BIN) scripts/verify-infra.sh
	$(BASH_BIN) scripts/verify-telephony.sh

smoke-restart:  ## Kiểm tra hạ tầng kèm down/up để xác nhận dữ liệu còn nguyên (A11)
	$(BASH_BIN) scripts/verify-infra.sh --restart

load-test:      ## Kiểm thử tải SIPp: make load-test (đổi bậc: STEPS="10 25 50" DURATION=30 EXTEN=1001)
	$(BASH_BIN) scripts/load-test.sh

docs-lint:      ## Kiểm tra ngân sách dòng tài liệu (không cần Docker)
	$(BASH_BIN) scripts/docs-lint.sh

verify:         ## Kiểm tra theo tầng (dùng LAYER="docs infra" để chọn tầng)
	$(BASH_BIN) scripts/verify.sh $(LAYER)

ai-eval:        ## Chấm chất lượng AI trên samples/ai (có tính tiền; đổi model: ARGS="-llm a,b")
	$(BASH_BIN) scripts/ai-eval.sh $(ARGS)

gen:            ## Sinh kiểu dữ liệu Go và client TypeScript từ contracts/
	node scripts/gen-contracts.mjs
