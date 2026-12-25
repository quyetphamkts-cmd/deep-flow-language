#!/bin/sh
# Thử logic khung giờ học (StudyPolicy.window) bằng JDK thường: sh tools/test/java/run.sh
set -e; D=$(cd "$(dirname "$0")" && pwd); O=$(mktemp -d)
javac -encoding UTF-8 -d "$O" "$D"/org/json/*.java "$D"/T.java "$D"/../../../android/app/src/main/java/vn/vietan/deepflow/study/StudyPolicy.java
java -Dfile.encoding=UTF-8 -cp "$O" T
