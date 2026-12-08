; C16, FR-SYS-009: khi gỡ cài trên Windows, hỏi có xóa dữ liệu của app hay giữ lại.
; Dữ liệu nằm ở %APPDATA%\translate-app (app đặt cố định thư mục này, xem src/main/index.ts).
; Không hỏi khi gỡ bản cũ để cài bản cập nhật (isUpdated), và mặc định giữ lại khi gỡ im lặng (/S).
!macro customUnInstall
  ${ifNot} ${isUpdated}
    SetShellVarContext current
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Xóa cả dữ liệu của Dịch họp (lịch sử cuộc họp, memo, từ điển, API key, cài đặt)?$\r$\n$\r$\nChọn Không để giữ lại dữ liệu cho lần cài sau." /SD IDNO IDNO keepData
      RMDir /r "$APPDATA\translate-app"
    keepData:
  ${endIf}
!macroend
