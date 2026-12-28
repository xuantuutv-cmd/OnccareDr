# OncoHub → Firestore: quy cách dữ liệu hóa trị cho OncoCare

Hướng đi: OncoHub (máy chủ trong LAN bệnh viện) **tự đẩy** dữ liệu lên Firestore của OncoCare
(project `oncocaer`). OncoCare chỉ đọc. Không mở cổng nào vào mạng bệnh viện.

## Cách ghi

- Ghi bằng **Firebase Admin SDK** với một service account riêng cho OncoHub
  (Python: `firebase_admin`, `firestore.client()`).
- Admin SDK không đi qua `firestore.rules`. Trong rules, web **không được ghi** vào collection này.
- File khóa service account để trên máy chủ OncoHub, không commit vào git, không gửi qua chat.
- Chỉ đẩy khi quản trị OncoHub đã bật đồng bộ trong Cấu hình.

## Collection `oncohubChemo`

Mỗi hồ sơ hóa trị của OncoHub là 1 document. **Document ID = `rec_<record_id của OncoHub>`**
(ổn định, không đổi khi người bệnh đổi mã y tế). Ghi đè cả document mỗi lần đồng bộ (`set`, không merge).

| Trường | Kiểu | Bắt buộc | Ghi chú |
|---|---|---|---|
| `schemaVersion` | number | có | `1` |
| `source` | string | có | `"oncohub"` |
| `sourceRecordId` | string | có | record_id bên OncoHub |
| `medicalId` | string | có | Mã y tế hiện hành, 8 chữ số dạng chuỗi (giữ số 0 đầu) |
| `previousMedicalIds` | array<string> | có (có thể rỗng) | Các mã y tế cũ |
| `name` | string | có | Họ tên |
| `gender` | string | có | `"Nam"` hoặc `"Nữ"` (đúng như vậy, có dấu) |
| `birthYear` | number | có | Ví dụ `1960` |
| `icd` | string | không | Ví dụ `"C50.9"` |
| `diagnosis` | string | không | Chẩn đoán dạng chữ, không lặp lại mã ICD |
| `tnm` | map | không | `{ prefix: "c"\|"p"\|"yp", T: "T2", N: "N1", M: "M0", stage: "IIB" }`, giá trị T/N/M có chữ cái đầu |
| `height` | number | không | cm |
| `weight` | number | không | kg |
| `protocol` | string | không | Tên phác đồ hiện tại |
| `cycles` | array<map> | không | Xem dưới |
| `nextAppointment` | string | không | `"YYYY-MM-DD"` |
| `cumulativeDoses` | array<map> | không | `{ drug, total, unit }` |
| `toxicity` | array<map> | không | `{ date: "YYYY-MM-DD", cycleNumber, items: [{ term, grade }] }` |
| `updatedAt` | string | có | ISO 8601 UTC, ví dụ `"2026-12-28T03:00:00Z"` |

`cycles[]`: `{ cycleNumber: number, date: "YYYY-MM-DD", protocol: string, drugs: [{ name, dose: number, unit: "mg" }] }`

**Không** đưa vào: số thẻ BHYT, CCCD, địa chỉ, số điện thoại, ghi chú tự do có thông tin cá nhân.

## OncoCare dùng dữ liệu thế nào

- Trong form bệnh nhân, nút **"Lấy từ OncoHub"** tìm theo Mã BN đang nhập, mã hiện hành và các mã cũ
  của hồ sơ OncoCare, khớp với `medicalId` hoặc `previousMedicalIds`.
- Hiện tóm tắt: hành chính, chẩn đoán/TNM, phác đồ, 6 chu kỳ gần nhất, ngày hẹn; cảnh báo nếu họ tên,
  giới, năm sinh hoặc mã khác với hồ sơ OncoCare.
- **"Điền vào form"** chỉ điền ô đang trống. Hồ sơ đã có thì không đổi thông tin hành chính.
  Người dùng phải bấm Lưu như bình thường.
- Chu kỳ OncoHub chỉ để xem, chưa tự nhập thành chu kỳ OncoCare.

## Đồng bộ vào hồ sơ OncoCare (bệnh nhân mới và cũ)

OncoHub đẩy **mọi bệnh nhân hóa trị**, mới hay cũ, mỗi khi thông tin thay đổi (mã y tế mới, họ tên,
năm sinh, chiều cao, cân nặng…) và **cập nhật `updatedAt`** mỗi lần có thay đổi.
`previousMedicalIds` phải chứa **mọi mã cũ** (cả mã cũ do gộp hồ sơ): OncoCare dựa vào đó để tìm đúng người.

Admin OncoCare mở **Cài đặt → Đồng bộ từ OncoHub**:

- **Hồ sơ đã có** (khớp `oncohubRecordId`, hoặc mã y tế/mã cũ khớp mã hiện hành/mã cũ OncoCare):
  hiện các thay đổi. Bấm "Cập nhật hồ sơ" hoặc "Cập nhật tất cả hồ sơ đã có".
  - Mã y tế mới: thành mã chính; mã cũ vào `previousPatientIds`, nhật ký có `method: 'CHANGE', source: 'oncohub'`.
  - Họ tên, giới, năm sinh, chiều cao, cân nặng: lấy theo OncoHub. Chẩn đoán chỉ điền nếu OncoCare còn trống.
  - Nếu OncoHub còn gửi một mã mà OncoCare đã đổi đi thì không quay về mã cũ.
- **Bệnh nhân mới** (không khớp mã nào): "Tạo hồ sơ mới", document ID = mã y tế.
  Nếu trùng họ tên + giới + năm sinh với một hồ sơ có mã khác: hỏi "Cùng người, dùng mã mới" / "Người khác, tạo hồ sơ mới".
- "Bỏ qua": không hiện lại cho đến khi OncoHub gửi bản có `updatedAt` mới hơn.
- Hồ sơ OncoCare đã đồng bộ được đánh dấu `oncohubRecordId` và `oncohubSyncedUpdatedAt`.

## Truy vấn OncoCare sẽ chạy

- `where('medicalId', '==', code)`
- `where('previousMedicalIds', 'array-contains', code)`

Cả hai dùng chỉ mục một trường mặc định của Firestore, không cần tạo chỉ mục ghép.

## Rules (đã thêm vào `firestore.rules`, chưa deploy)

```
match /oncohubChemo/{recordId} {
  allow read: if canUseOncoCare();
  allow write: if false;
}
```
