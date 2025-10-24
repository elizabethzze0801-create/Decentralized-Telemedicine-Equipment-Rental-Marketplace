(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-EQUIPMENT-ID u101)
(define-constant ERR-INVALID-RENTAL-DURATION u102)
(define-constant ERR-INVALID-RENTAL-FEE u103)
(define-constant ERR-INVALID-DEPOSIT u104)
(define-constant ERR-RENTAL-NOT-FOUND u105)
(define-constant ERR-RENTAL-EXPIRED u106)
(define-constant ERR-INVALID-STATUS u107)
(define-constant ERR-INSUFFICIENT-BALANCE u108)
(define-constant ERR-ALREADY-ACTIVE u109)
(define-constant ERR-INVALID-TIMESTAMP u110)
(define-constant ERR-INVALID-ESCROW u111)
(define-constant ERR-NFT-NOT-OWNED u112)

(define-data-var next-rental-id uint u0)
(define-data-var max-rentals uint u10000)
(define-data-var authority-contract (optional principal) none)

(define-map rentals
  uint
  {
    equipment-id: uint,
    renter: principal,
    owner: principal,
    rental-fee: uint,
    deposit: uint,
    start-time: uint,
    duration: uint,
    status: (string-ascii 20),
    escrow-id: uint,
    penalty-fee: uint
  }
)

(define-map rental-by-equipment
  uint
  uint
)

(define-map rental-updates
  uint
  {
    updated-status: (string-ascii 20),
    update-time: uint,
    updater: principal
  }
)

(define-read-only (get-rental (id uint))
  (map-get? rentals id)
)

(define-read-only (get-rental-by-equipment (equipment-id uint))
  (map-get? rental-by-equipment equipment-id)
)

(define-read-only (get-rental-updates (id uint))
  (map-get? rental-updates id)
)

(define-read-only (get-rental-count)
  (ok (var-get next-rental-id))
)

(define-private (validate-equipment-id (id uint))
  (if (> id u0)
      (ok true)
      (err ERR-INVALID-EQUIPMENT-ID))
)

(define-private (validate-rental-duration (duration uint))
  (if (and (> duration u0) (<= duration u365))
      (ok true)
      (err ERR-INVALID-RENTAL-DURATION))
)

(define-private (validate-rental-fee (fee uint))
  (if (> fee u0)
      (ok true)
      (err ERR-INVALID-RENTAL-FEE))
)

(define-private (validate-deposit (deposit uint))
  (if (> deposit u0)
      (ok true)
      (err ERR-INVALID-DEPOSIT))
)

(define-private (validate-status (status (string-ascii 20)))
  (if (or (is-eq status "active") (is-eq status "completed") (is-eq status "disputed"))
      (ok true)
      (err ERR-INVALID-STATUS))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-principal (p principal))
  (if (not (is-eq p 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-NOT-AUTHORIZED))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-principal contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-rentals (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-INVALID-RENTAL-DURATION))
    (asserts! (is-some (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set max-rentals new-max)
    (ok true)
  )
)

(define-public (create-rental
  (equipment-id uint)
  (renter principal)
  (owner principal)
  (rental-fee uint)
  (deposit uint)
  (duration uint)
  (escrow-id uint)
  (penalty-fee uint)
)
  (let (
        (next-id (var-get next-rental-id))
        (current-max (var-get max-rentals))
      )
    (asserts! (< next-id current-max) (err ERR-INVALID-RENTAL-DURATION))
    (try! (validate-equipment-id equipment-id))
    (try! (validate-rental-duration duration))
    (try! (validate-rental-fee rental-fee))
    (try! (validate-deposit deposit))
    (try! (validate-principal renter))
    (try! (validate-principal owner))
    (asserts! (is-none (map-get? rental-by-equipment equipment-id)) (err ERR-ALREADY-ACTIVE))
    (asserts! (is-some (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (map-set rentals next-id
      {
        equipment-id: equipment-id,
        renter: renter,
        owner: owner,
        rental-fee: rental-fee,
        deposit: deposit,
        start-time: block-height,
        duration: duration,
        status: "active",
        escrow-id: escrow-id,
        penalty-fee: penalty-fee
      }
    )
    (map-set rental-by-equipment equipment-id next-id)
    (var-set next-rental-id (+ next-id u1))
    (print { event: "rental-created", id: next-id })
    (ok next-id)
  )
)

(define-public (update-rental-status
  (rental-id uint)
  (new-status (string-ascii 20))
)
  (let ((rental (map-get? rentals rental-id)))
    (match rental
      r
        (begin
          (asserts! (or (is-eq (get renter r) tx-sender) (is-eq (get owner r) tx-sender)) (err ERR-NOT-AUTHORIZED))
          (try! (validate-status new-status))
          (try! (validate-timestamp block-height))
          (asserts! (not (is-eq (get status r) "completed")) (err ERR-INVALID-STATUS))
          (map-set rentals rental-id
            {
              equipment-id: (get equipment-id r),
              renter: (get renter r),
              owner: (get owner r),
              rental-fee: (get rental-fee r),
              deposit: (get deposit r),
              start-time: (get start-time r),
              duration: (get duration r),
              status: new-status,
              escrow-id: (get escrow-id r),
              penalty-fee: (get penalty-fee r)
            }
          )
          (map-set rental-updates rental-id
            {
              updated-status: new-status,
              update-time: block-height,
              updater: tx-sender
            }
          )
          (if (is-eq new-status "completed")
              (map-delete rental-by-equipment (get equipment-id r))
              (ok true))
          (print { event: "rental-status-updated", id: rental-id, status: new-status })
          (ok true)
        )
      (err ERR-RENTAL-NOT-FOUND)
    )
  )
)

(define-public (end-rental
  (rental-id uint)
)
  (let ((rental (map-get? rentals rental-id)))
    (match rental
      r
        (begin
          (asserts! (is-eq (get owner r) tx-sender) (err ERR-NOT-AUTHORIZED))
          (asserts! (is-eq (get status r) "active") (err ERR-INVALID-STATUS))
          (asserts! (> (+ (get start-time r) (get duration r)) block-height) (err ERR-RENTAL-EXPIRED))
          (map-set rentals rental-id
            {
              equipment-id: (get equipment-id r),
              renter: (get renter r),
              owner: (get owner r),
              rental-fee: (get rental-fee r),
              deposit: (get deposit r),
              start-time: (get start-time r),
              duration: (get duration r),
              status: "completed",
              escrow-id: (get escrow-id r),
              penalty-fee: (get penalty-fee r)
            }
          )
          (map-set rental-updates rental-id
            {
              updated-status: "completed",
              update-time: block-height,
              updater: tx-sender
            }
          )
          (map-delete rental-by-equipment (get equipment-id r))
          (print { event: "rental-ended", id: rental-id })
          (ok true)
        )
      (err ERR-RENTAL-NOT-FOUND)
    )
  )
)