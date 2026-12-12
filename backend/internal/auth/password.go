package auth

import "golang.org/x/crypto/bcrypt"

// HashPassword băm mật khẩu bằng bcrypt (không lưu mật khẩu thô trong DB).
func HashPassword(plain string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(plain), bcrypt.DefaultCost)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

// CheckPassword đối chiếu mật khẩu thô với chuỗi băm bcrypt trong DB.
func CheckPassword(hash, plain string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(plain)) == nil
}
