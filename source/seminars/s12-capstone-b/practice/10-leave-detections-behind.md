## 10. Leave detections behind

One rule for each incident. A: the app's key should only ever upload, so any other action by it is an alarm. B: a whole-zone order export with customer fields is never part of the nightly job.

```tool siem
{"q": "source=*audit.json identity=app-uploads action!=PutObject | stats count by source_ip", "n": 1, "files": ["cloud/audit.json"], "blank": ["q"]}
```

```tool sigma
{"rule": "title: Bulk export of customer orders from the warehouse system\nid: 7d2e4b10-3c6a-4f1e-9b2d-5a0c00001202\nstatus: experimental\ndescription: The WMS report tool exporting orders with customer fields is not part of any scheduled job. Pick lists are fine; whole-zone order exports with names, phones and addresses need a ticket.\nlogsource:\n  product: windows\n  service: security\ndetection:\n  selection:\n    EventID: 4688\n    NewProcessName|endswith: '\\wmsreport.exe'\n    CommandLine|contains|all:\n      - '/export orders'\n      - 'address'\n  condition: selection\nfalsepositives:\n  - An approved data request from Legal or the DPO; it has a ticket number\nlevel: high\ntags:\n  - attack.collection\n  - attack.t1005\n", "n": 1, "ls": true, "blank": ["rule"]}
```

- [ ] The search finds one source doing something other than uploading
- [ ] The Sigma rule matches the insider's export and not the nightly pick list
- [ ] For each, the time it would have fired, against the time MedKart noticed

?> How many non-upload actions did the app's key make from 198.51.100.140? :: 8

?> How many hours earlier than 06:40 would the Sigma rule have fired on incident B? (whole hours) :: 5
