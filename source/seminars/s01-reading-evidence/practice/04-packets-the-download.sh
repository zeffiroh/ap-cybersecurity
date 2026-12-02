cd ~/case
tshark -r capture.pcap -Y 'http.request' -T fields -e frame.time_relative -e ip.src -e http.host -e http.request.uri -e http.user_agent
