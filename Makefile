GNO ?= gno
NS ?=

# Stdlib checkout (github.com/gnolang/gno). Defaults to $(HOME)/gno when present.
GNO_ROOT ?=
ifeq ($(GNO_ROOT),)
ifneq ($(wildcard $(HOME)/gno/gnovm),)
GNO_ROOT := $(HOME)/gno
endif
endif

GNO_FLAGS :=
ifneq ($(GNO_ROOT),)
GNO_FLAGS += -root-dir $(GNO_ROOT)
endif

DEV_FLAGS :=
ifneq ($(GNO_ROOT),)
DEV_FLAGS += -root $(GNO_ROOT)
endif

.PHONY: fmt lint test sdk-test web-build dev ns deploy-testnet deploy-mainnet

fmt:
	$(GNO) fmt -w ./p ./r

lint:
	$(GNO) lint $(GNO_FLAGS) ./p/... ./r/...

test:
	$(GNO) test $(GNO_FLAGS) ./p/... ./r/...

sdk-test:
	npm test --prefix sdk

web-build:
	npm run build --prefix web

dev:
	gnodev local $(DEV_FLAGS)

ns:
	./scripts/set-ns.sh $(NS)

deploy-testnet:
	./scripts/deploy.sh testnet

deploy-mainnet:
	./scripts/deploy.sh mainnet
