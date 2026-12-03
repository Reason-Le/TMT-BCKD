Mỗi khi sửa code xong, bạn chỉ cần gõ 2 cụm lệnh sau trong Terminal:

Đẩy code lên web Dashboard (Apps Script):

Bash
clasp.cmd push
Lưu phiên bản lên GitHub:

Bash
git add . && git commit -m "mo ta ngan gon sua gi" && git push
Lưu ý nhỏ khi chạy trên Windows: Nếu Terminal báo lỗi quyền thực thi script (running scripts is disabled on this system) khi gõ clasp, hãy đổi loại Terminal từ PowerShell sang Command Prompt (cmd) bằng dấu mũi tên nhỏ bên cạnh nút + ở góc phải khung Terminal.