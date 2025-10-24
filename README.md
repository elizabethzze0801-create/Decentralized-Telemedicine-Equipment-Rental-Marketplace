# 🏥 Decentralized Telemedicine Equipment Rental Marketplace

Welcome to a revolutionary platform that makes telemedicine equipment accessible and trustworthy! This Web3 project addresses the real-world problem of limited access to authentic medical equipment in remote or underserved areas, where centralized rentals often suffer from high costs, counterfeit risks, and logistical inefficiencies. By leveraging the Stacks blockchain and Clarity smart contracts, we create a decentralized marketplace where equipment is represented as NFTs for verifiable authenticity, enabling secure rentals, transparent tracking, and peer-to-peer transactions without intermediaries.

## ✨ Features

🔒 NFT-based authenticity tracking to prevent counterfeits  
📍 Peer-to-peer rentals for telemedicine gear like diagnostic tools, monitors, and telehealth kits  
💰 Secure escrow payments with automated releases  
📅 Time-bound rental agreements with automatic extensions or penalties  
✅ User verification and reputation system for trust  
🚚 On-chain logistics tracking for equipment delivery and return  
⚖️ Dispute resolution mechanism for fair outcomes  
📊 Review and rating system to build community trust  

## 🛠 How It Works

This project utilizes 8 Clarity smart contracts to handle various aspects of the marketplace, ensuring security, transparency, and efficiency on the Stacks blockchain.

### Smart Contracts Overview
1. **UserRegistry.clar**: Manages user registration, KYC-like verification, and profile updates.  
2. **EquipmentNFT.clar**: Handles minting, transferring, and verifying NFTs representing physical telemedicine equipment for authenticity.  
3. **MarketplaceListing.clar**: Allows owners to list equipment for rent, set prices, and manage availability.  
4. **RentalAgreement.clar**: Creates binding rental contracts with terms like duration, fees, and conditions.  
5. **EscrowPayment.clar**: Secures funds in escrow during rentals, releasing them upon successful completion or handling refunds.  
6. **LogisticsTracker.clar**: Tracks equipment status (e.g., shipped, received, returned) via on-chain updates.  
7. **DisputeResolution.clar**: Enables dispute filing and resolution through simple voting or oracle integration.  
8. **ReviewsAndRatings.clar**: Allows post-rental reviews and calculates reputation scores for users and equipment.

**For Equipment Owners**  
- Register as a user via UserRegistry.  
- Mint an NFT for your equipment using EquipmentNFT, including a unique hash of authenticity proofs (e.g., serial number, manufacturer cert).  
- List it on the marketplace with MarketplaceListing, specifying rental terms.  
- When a renter books, a RentalAgreement is created, and funds go into EscrowPayment.  
- Update status in LogisticsTracker during shipping/return.  

Boom! Earn passive income from your idle telemedicine gear while ensuring it's authenticated via NFTs.

**For Renters**  
- Browse listings and verify equipment authenticity with EquipmentNFT.  
- Initiate a rental through RentalAgreement, paying into EscrowPayment.  
- Track delivery via LogisticsTracker.  
- Upon return, funds are released automatically. If issues arise, file a dispute with DisputeResolution.  
- Leave a review in ReviewsAndRatings to help the community.  

That's it! Secure, authentic rentals at your fingertips.

**For Verifiers/ Auditors**  
- Use EquipmentNFT to check ownership and authenticity hashes.  
- Query RentalAgreement or LogisticsTracker for rental history and status.  
- Access ReviewsAndRatings for reputation insights.  

This decentralized approach reduces fraud, lowers costs, and improves access to vital telemedicine equipment worldwide.