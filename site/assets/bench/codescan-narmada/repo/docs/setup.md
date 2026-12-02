# Setting up TempWatch on a new laptop

1. Install Python 3.12 and run `pip install -r requirements.txt`.
2. Copy `example.env` to `.env` and fill in your own keys. Never commit `.env`.
3. Truck readings are uploaded to Stratus Cloud storage. Ask Hetal for your own
   access key. The key ID below is the cloud provider's published example from its
   documentation. It belongs to nobody and does not work:

       SCKAEXAMPLE00000

4. Run `python -m app.main` and open http://localhost:8080.
