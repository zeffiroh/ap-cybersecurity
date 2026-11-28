print("Practical 9: break a Caesar cipher by trying every shift")
print("Class 11 Computer Science, Rongali Public School")

secret = input("Enter the coded message: ")

for shift in range(1, 26):
    out = ""
    for ch in secret:
        if ch.isupper():
            out += chr((ord(ch) - 65 - shift) % 26 + 65)
        elif ch.islower():
            out += chr((ord(ch) - 97 - shift) % 26 + 97)
        else:
            out += ch
    print(shift, out)
