cd ~/case/captured
grep -E 'HIGH|CRITICAL|Total|root' trivy-video-api.txt
echo ---
grep FAILED checkov-main-tf.txt | cut -c1-80
echo ---
grep ^FAIL prowler-kitaab-prod.csv | cut -d, -f2,4,5
